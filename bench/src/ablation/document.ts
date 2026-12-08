import { hasChildHeading } from '../../../packages/terset/src/child-table-decode.ts';
import type { JsonRoot } from '@stackdeck/terset';
import { readCell, validate } from '../../../packages/terset/src/cell-syntax.ts';
import { isHoisted, parseHeaderCell } from '../../../packages/terset/src/compact-decode.ts';
import { matchEntry, NAMED_MARKER, object } from '../../../packages/terset/src/entry-syntax.ts';

export interface PlainTable {
  header: string;
  rows: string[];
  keyed: boolean;
}

interface Visitors {
  table?: (table: PlainTable) => PlainTable;
  scalar?: (line: string, valueStart: number) => string;
  array?: (line: string) => string;
}

export function parseJsonRoot(text: string): JsonRoot {
  const value: unknown = JSON.parse(text);
  validate(value);
  if (!Array.isArray(value) && !object(value)) throw new SyntaxError('Expected a JSON object or array');
  return value;
}

/** Walk physical entry boundaries so header-like strings in rows stay data. */
export function mapDocument(text: string, visitors: Visitors): string {
  if (text === '{}') return text;
  const lines = text.split('\n');
  const output: string[] = [];

  function table(headerIndex: number, count: number, keyed: boolean): number {
    const header = lines[headerIndex];
    if (header === undefined || !Number.isSafeInteger(count) || count < 2 || headerIndex + count >= lines.length) {
      throw new SyntaxError('Invalid ablation table bounds');
    }
    if (hasChildHeading(header)) {
      // Child header, field tags and child rows start with a space. Every
      // parent row, including an empty row, remains unindented.
      let next = headerIndex + 1;
      for (let row = 0; row <= count; row++) {
        while (lines[next]?.startsWith(' ')) next++;
        if (row < count) next++;
      }
      if (next > lines.length) throw new SyntaxError('Invalid ablation child-table bounds');
      for (const line of lines.slice(headerIndex, next)) output.push(line);
      return next;
    }
    const next = headerIndex + count + 1;
    const block = { header, rows: lines.slice(headerIndex + 1, next), keyed };
    const mapped = visitors.table?.(block) ?? block;
    output.push(mapped.header);
    for (const row of mapped.rows) output.push(row);
    return next;
  }

  const first = lines[0] ?? '';
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/.exec(first)?.[1] : undefined;
  if (rootCount !== undefined) {
    output.push(first);
    if (table(1, Number(rootCount), false) !== lines.length) throw new SyntaxError('Unexpected lines after root table');
  } else if (first.startsWith('[') || first.startsWith('@[')) {
    if (lines.length !== 1) throw new SyntaxError('Unexpected lines after inline array');
    return visitors.array?.(first) ?? first;
  } else {
    let index = 0;
    while (index < lines.length) {
      const line = lines[index++] ?? '';
      const entry = matchEntry(line, true);
      if (!entry) throw new SyntaxError('Expected ablation root field');
      const count = entry.listCount ?? entry.keyedCount;
      if (count === undefined) {
        output.push(visitors.scalar?.(line, line.length - entry.rest.length + 1) ?? line);
      } else {
        output.push(line);
        index = table(index, Number(count), entry.keyedCount !== undefined);
      }
    }
  }
  return output.join('\n');
}

export function activeColumns(table: PlainTable) {
  const fields = table.header.split('\t').slice(table.keyed ? 1 : 0);
  if (fields.at(-1) === NAMED_MARKER) return [];
  return fields.map(field => parseHeaderCell(field, raw => readCell(raw))).filter(field => !isHoisted(field.modifier));
}
