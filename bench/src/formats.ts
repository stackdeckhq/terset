import { rulesFor, decode as decodeTerset, encode as encodeTerset } from '@stackdeck/terset';
import { decode as decodeToon, encode as encodeToon } from '@toon-format/toon';
import { encode as tokenize } from 'gpt-tokenizer/encoding/o200k_base';
import { DEFAULT_TERSET_FORMAT, jsonRootSchema } from './schema.ts';
import type { Corruption, Dataset, Format, JsonRoot, Question, TersetFormat } from './schema.ts';

// JSON and TOON primers are copied verbatim from the upstream benchmark.
export const PRIMERS = {
  'markdown-table': 'Markdown table: The first row names the columns. Pipes separate cells. A backslash escapes a pipe or a backslash, and <br> marks a line break.',
  csv: 'CSV: The first row names the columns. Commas separate fields. Quoted fields use doubled quotes for literal quotes. Empty fields are blank or null.',
  'json-compact': 'JSON (compact): Strict JSON without extra whitespace.',
  'json-pretty': 'JSON: Strict JSON objects/arrays with repeated keys per row.',
  toon: 'TOON: Indentation-based. Arrays declare length and fields (e.g., items[N]{f1,f2}:). Rows use single delimiter. Values may be quoted. Keyed maps use key[N:]{fields}: with one `entrykey: values` row per entry. A tabular field may carry sub-fields, e.g. users[N]{name,address{city,country}}:.',
};
export interface Prompt { system: string; user: string }

export function primerFor(format: Format, validText: string): string {
  if (format === 'terset') return rulesFor(validText);
  return PRIMERS[format];
}

function tableCells(data: JsonRoot): [string[], ...string[][]] {
  const lists = Object.values(data);
  const rows = lists[0];
  const error = new Error('Table formats require a single list of flat records with columns');
  if (Array.isArray(data) || lists.length !== 1 || !Array.isArray(rows)) throw error;
  const columns = new Set<string>();
  const records = rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw error;
    const cells = new Map<string, string>();
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && typeof value === 'object') throw error;
      columns.add(key);
      cells.set(key, String(value ?? ''));
    }
    return cells;
  });
  if (!columns.size) throw error;
  const header = [...columns];
  return [header, ...records.map(record => header.map(key => record.get(key) ?? ''))];
}

function csvField(value: string): string {
  return /[,"\r\n]/u.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

export function encode(format: Format, data: JsonRoot, tersetFormat: TersetFormat = DEFAULT_TERSET_FORMAT): string {
  switch (format) {
    case 'markdown-table': {
      const [header, ...rows] = tableCells(data);
      const escapeCell = (value: string) => value.replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r\n?|\n/gu, '<br>');
      return [header, header.map(() => '---'), ...rows].map(row => `| ${row.map(escapeCell).join(' | ')} |`).join('\n');
    }
    case 'csv': return tableCells(data).map(row => row.map(csvField).join(',')).join('\r\n');
    case 'json-compact': return JSON.stringify(data);
    case 'json-pretty': return JSON.stringify(data, null, 2);
    case 'toon': return encodeToon(data);
    case 'terset': return encodeTerset(data, { format: tersetFormat });
  }
}

export function decode(format: Format, text: string): JsonRoot {
  switch (format) {
    case 'csv':
    case 'markdown-table': throw new Error(`Decoding ${format} is unsupported because JSON types are lost`);
    case 'json-compact':
    case 'json-pretty': return jsonRootSchema.parse(JSON.parse(text) as unknown);
    case 'toon': return jsonRootSchema.parse(decodeToon(text));
    case 'terset': return decodeTerset(text);
  }
}

/** Expands the dictionary of text already written by the Terset encoder. */
export function expandTersetDictionary(text: string): string {
  if (!text.startsWith('@dict ')) return text;
  const newline = text.indexOf('\n');
  const terms: unknown = JSON.parse(text.slice('@dict '.length, newline));
  if (!Array.isArray(terms)) throw new Error('Invalid structural fixture: dictionary entries required');
  return text.slice(newline + 1).replace(/\^(\^|[0-9a-z])/gu, (_marker, index: string) => {
    if (index === '^') return '^';
    const term: unknown = terms[Number.parseInt(index, 36)];
    if (typeof term !== 'string') throw new Error('Invalid structural fixture: missing dictionary entry');
    return term;
  });
}

function corruptJson(data: Dataset['data'], corruption: Corruption): Dataset['data'] {
  const copy = structuredClone(data);
  const targetKey = corruption.targetKey ?? 'employees';
  const rows = copy[targetKey];
  if (!Array.isArray(rows)) throw new Error('Invalid structural fixture: target must be a top-level list');
  switch (corruption.kind) {
    case 'control': break;
    case 'truncated': {
      const start = corruption.startIndex ?? rows.length - corruption.removeRecordCount;
      if (start < 0 || start + corruption.removeRecordCount > rows.length) throw new Error('Invalid structural fixture: removal range');
      rows.splice(start, corruption.removeRecordCount);
      break;
    }
    case 'extra-rows': {
      // Appended rows must fit the existing table header, or TOON and Terset
      // would print them in another layout under the original header.
      const first: unknown = rows[0];
      const fields = first && typeof first === 'object' && !Array.isArray(first) ? Object.keys(first).join('\n') : undefined;
      if (corruption.appendRecords.some(record => Object.keys(record).join('\n') !== fields)) {
        throw new Error('Invalid structural fixture: appended fields differ');
      }
      rows.push(...corruption.appendRecords);
      break;
    }
    case 'duplicate-row': {
      const row = rows[corruption.targetRecordIndex];
      if (row === undefined) throw new Error('Invalid structural fixture: duplicate index');
      rows.splice(corruption.targetRecordIndex + 1, 0, structuredClone(row));
      break;
    }
    case 'width-mismatch':
    case 'missing-fields':
      for (const index of corruption.targetRecordIndices) {
        const employee = rows[index];
        if (!employee || Array.isArray(employee) || typeof employee !== 'object') throw new Error('Invalid structural fixture');
        if (!(corruption.targetFieldName in employee)) throw new Error('Invalid structural fixture: missing field');
        rows[index] = Object.fromEntries(Object.entries(employee).filter(([field]) => field !== corruption.targetFieldName));
      }
  }
  return copy;
}

// Keep table headers intact while editing the encoded record rows. This mirrors
// the upstream corruption seam. JSON keeps valid framing after the edit.
export function encodeDataset(format: Format, dataset: Dataset, tersetFormat: TersetFormat = DEFAULT_TERSET_FORMAT): string {
  const corruption = dataset.corruption;
  if ((format === 'csv' || format === 'markdown-table')
    && (!dataset.metadata.supportsCSV || (corruption && corruption.kind !== 'control'))) {
    throw new Error(`${format} requires an undamaged flat dataset: ${dataset.name}`);
  }
  const text = encode(format, dataset.data, tersetFormat);
  if (!corruption || corruption.kind === 'control') return text;
  const damaged = corruptJson(dataset.data, corruption);
  if (format === 'json-compact' || format === 'json-pretty') return encode(format, damaged);
  const targetKey = corruption.targetKey ?? 'employees';
  const sourceRows = dataset.data[targetKey];
  if (!Array.isArray(sourceRows) || Object.keys(dataset.data).length !== 1) throw new Error('Invalid structural fixture: one top-level list required');
  const lines = text.split('\n');
  const dictionary = format === 'terset' && text.startsWith('@dict ');
  const expanded = dictionary ? expandTersetDictionary(text).split('\n') : lines;
  const headerCount = format === 'toon' ? 1 : dictionary ? 3 : 2;
  if (lines.length !== sourceRows.length + headerCount) throw new Error('Invalid structural fixture: single-line table rows required');
  const headers = lines.slice(0, headerCount);
  const rows = lines.slice(headerCount);
  switch (corruption.kind) {
    case 'truncated': rows.splice(corruption.startIndex ?? rows.length - corruption.removeRecordCount, corruption.removeRecordCount); break;
    case 'extra-rows': {
      const extendedText = encode(format, damaged, tersetFormat);
      const extended = (format === 'terset' ? expandTersetDictionary(extendedText) : extendedText).split('\n');
      const baseCols = (line: string | undefined) => (line ?? '').split('\t').map(c => c.split(/==|\+=|~|=/u, 1)[0] ?? c).join('\t');
      if (baseCols(extended[1]) !== baseCols(expanded[1]) && format === 'terset') throw new Error('Invalid structural fixture: appended fields differ');
      if (dictionary && extendedText.split('\n')[0] === headers[0]) {
        rows.push(...extendedText.split('\n').slice(headerCount + sourceRows.length));
      } else {
        const appended = extended.slice((format === 'toon' ? 1 : 2) + sourceRows.length);
        rows.push(...(dictionary ? appended.map(row => row.replaceAll('^', '^^')) : appended));
      }
      break;
    }
    case 'duplicate-row': rows.splice(corruption.targetRecordIndex + 1, 0, ...rows.slice(corruption.targetRecordIndex, corruption.targetRecordIndex + 1)); break;
    case 'width-mismatch':
    case 'missing-fields': {
      const delimiter = format === 'toon' ? ',' : '\t';
      const header = format === 'toon' ? headers[0]?.match(/\{(.*)\}/)?.[1] : expanded[1];
      const cols = header?.split(delimiter) ?? [];
      let fieldIndex = -1;
      if (format === 'toon') {
        fieldIndex = cols.indexOf(corruption.targetFieldName);
      } else {
        let active = 0;
        for (const col of cols) {
          const base = col.split(/==|\+=|~|=/u, 1)[0] ?? col;
          const hoisted = col.includes('==') || col.includes('+=');
          if (base === corruption.targetFieldName) {
            if (!hoisted) fieldIndex = active;
            break;
          }
          if (!hoisted) active++;
        }
      }
      if (fieldIndex < 0) throw new Error('Missing structural field');
      for (const index of corruption.targetRecordIndices) {
        const row = rows[index];
        if (row === undefined) throw new Error('Invalid structural fixture: missing target row');
        const cells = row.split(delimiter);
        cells.splice(fieldIndex, 1);
        if (format === 'terset' && corruption.kind === 'width-mismatch') cells.push('');
        rows[index] = cells.join(delimiter);
      }
      break;
    }
  }
  return [...headers, ...rows].join('\n');
}

const DATA_START = 'Given the following data in ';
const DATA_END = '\n```';
const QUESTION_START = '\n\nQuestion: ';

export function makePrompt(question: Question, format: Format, data: string, primer: string | null = primerFor(format, data)): Prompt {
  const label = format;
  return {
    system: primer === null ? 'Read the supplied data.' : `Read the supplied data.\n\n${primer}`,
    user: `${DATA_START}${label} format:\n\n\`\`\`\n${data}${DATA_END}${QUESTION_START}${question.prompt}\n\nAnswer format requirements:\n- Provide only the value itself, no explanation\n- For numbers: output digits only (no commas, currency symbols, or units)\n- For dates/field names: use the exact string from the data\n- For lists: output comma-separated values with no spaces\n\nAnswer:`,
  };
}

export function splitDataPrefix(user: string): [dataPrefix: string, suffix: string] | undefined {
  if (!user.startsWith(DATA_START)) return undefined;
  const marker = DATA_END + QUESTION_START;
  const boundary = user.indexOf(marker);
  if (boundary < 0 || boundary !== user.lastIndexOf(marker)) return undefined;
  const end = boundary + DATA_END.length;
  return [user.slice(0, end), user.slice(end)];
}

export function estimateInputTokens(prompt: Prompt): number {
  return tokenize(prompt.system).length + tokenize(prompt.user).length;
}
