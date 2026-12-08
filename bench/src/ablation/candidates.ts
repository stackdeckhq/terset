import { decode, encode, rulesFor } from '@stackdeck/terset';
import type { FormatVersion, JsonRoot } from '@stackdeck/terset';
import { PRIMERS } from '../formats.ts';
import { activeColumns, mapDocument, parseJsonRoot } from './document.ts';
import { INLINE_RULES, mapInline } from './inline.ts';
import { ISO_RULES, mapIso } from './iso.ts';
import { decodeDictionary, decodeReferences, encodeDictionary, encodeReferences } from './references.ts';
import { variantRules } from './primer.ts';
import { cheaper, wireTokens, withRules } from './tokens.ts';
import type { Wire } from './tokens.ts';

export { wireTokens } from './tokens.ts';
export const CANDIDATES = [
  'baseline', 'visible-default-40', 'visible-default-60', 'visible-default-100',
  'token-gate', 'inline-bare', 'iso-pack', 'dictionary', 'column-ref', 'primer-short', 'primer-precise',
] as const;
export type Candidate = typeof CANDIDATES[number];

const baseline = (data: JsonRoot, format: FormatVersion = '1.6'): Wire => {
  const text = encode(data, { format });
  return { text, rules: rulesFor(text) };
};

function trailingDefaults(text: string, threshold: number | undefined): string {
  return mapDocument(text, { table: table => {
    const columns = activeColumns(table);
    const position = columns.length - 1 + (table.keyed ? 1 : 0);
    const last = columns.at(-1)?.modifier;
    const literal = last?.kind === 'default' ? last.encoded : last?.kind === 'template' ? last.defaultRaw : undefined;
    if (literal === undefined) return table;
    const cells = table.rows.map(row => row === '' ? [] : row.split('\t'));
    if (threshold !== undefined) {
      const omitted = cells.filter(row => !row[position]).length;
      if (omitted / cells.length >= threshold) return table;
      for (const row of cells) {
        if (!row[position]) {
          while (row.length < position) row.push('');
          row[position] = literal;
        }
      }
    } else {
      for (const row of cells) {
        if (row[position] !== literal) continue;
        row.pop();
        while (row.at(-1) === '') row.pop();
      }
    }
    return { ...table, rows: cells.map(row => row.join('\t')) };
  } });
}

function tokenGate(data: JsonRoot, base: Wire): Wire {
  const choices: Wire[] = [
    base,
    baseline(data, '1.5'),
    baseline(data, '1.3'),
    baseline(data, '1.0'),
    { text: JSON.stringify(data), rules: PRIMERS['json-compact'], wireFormat: 'json' },
  ];
  return choices.reduce((best, choice) => wireTokens(choice) < wireTokens(best) ? choice : best);
}

const DEFAULT_THRESHOLDS = { 'visible-default-40': 0.4, 'visible-default-60': 0.6, 'visible-default-100': 1 };

export function encodeCandidate(data: JsonRoot, candidate: Candidate, base = baseline(data)): Wire {
  switch (candidate) {
    case 'baseline': return base;
    case 'visible-default-40':
    case 'visible-default-60':
    case 'visible-default-100':
      return { ...base, text: trailingDefaults(base.text, DEFAULT_THRESHOLDS[candidate]) };
    case 'token-gate': return tokenGate(data, base);
    case 'inline-bare': return withRules(base, mapInline(base.text, 'encode'), INLINE_RULES);
    case 'iso-pack': return cheaper(base, withRules(base, mapIso(base.text, 'encode'), ISO_RULES));
    case 'dictionary': return encodeDictionary(base);
    case 'column-ref': return encodeReferences(base);
    case 'primer-short':
    case 'primer-precise': return { text: base.text, rules: variantRules(base.rules, candidate) };
  }
}

export function decodeCandidate(text: string, candidate: Candidate): JsonRoot {
  let data: JsonRoot;
  switch (candidate) {
    case 'baseline':
    case 'primer-short':
    case 'primer-precise': return decode(text);
    case 'visible-default-40':
    case 'visible-default-60':
    case 'visible-default-100':
      data = decode(trailingDefaults(text, undefined));
      break;
    case 'token-gate':
      if (text.startsWith('{') || text.startsWith('[')) {
        try {
          data = parseJsonRoot(text);
        } catch {
          data = decode(text);
        }
      } else {
        data = decode(text);
      }
      break;
    case 'inline-bare': data = decode(mapInline(text, 'decode')); break;
    case 'iso-pack': data = decode(mapIso(text, 'decode')); break;
    case 'dictionary': data = decode(decodeDictionary(text)); break;
    case 'column-ref': data = decode(decodeReferences(text)); break;
  }
  if (encodeCandidate(data, candidate).text !== text) throw new SyntaxError('Noncanonical ablation text');
  return data;
}
