import { decode, encode } from '@stackdeck/terset';
import type { JsonObject, JsonRoot, JsonValue } from '@stackdeck/terset';
import type { Records } from './schema.ts';

const NAMED_CELL = /^("(?:[^"\\]|\\.)*"|[\w.-]+)=(.+)$/;

function expandRow(cells: string[], fields: string[]): string[] {
  if (cells.length === fields.length) return cells;
  if (cells.length > fields.length) throw new SyntaxError('Wrong cell count.');
  const firstNamed = cells.findIndex(cell => NAMED_CELL.test(cell));
  if (firstNamed < 0) throw new SyntaxError('Short row has no named cells.');

  const expanded = fields.map((_, index) => index < firstNamed ? cells[index] ?? '' : '');
  const seen = new Set<number>();
  for (const cell of cells.slice(firstNamed)) {
    const match = NAMED_CELL.exec(cell);
    if (!match || match[1] === undefined || match[2] === undefined) throw new SyntaxError('Expected name=value cell.');
    const index = fields.indexOf(match[1]);
    if (index < firstNamed || seen.has(index)) throw new SyntaxError('Unknown or repeated name in short row.');
    seen.add(index);
    expanded[index] = match[2];
  }
  return expanded;
}

function normalizeCell(cell: string, id: boolean): string {
  if (!cell.startsWith('"') || !cell.endsWith('"')) return cell;
  const value: unknown = JSON.parse(cell);
  if (typeof value !== 'string') throw new SyntaxError('Expected a JSON string cell.');
  if (id) {
    if (value === '' || /[\t\r\n]/.test(value)) throw new SyntaxError('Invalid string id.');
    return value;
  }
  return encode({ value }).slice('value: '.length);
}

function normalizeTable(text: string): string {
  const [count, header, ...rows] = text.split('\n');
  if (!count || !header || Number(count.slice(1, -1)) !== rows.length) throw new SyntaxError('Row count mismatch.');
  const fields = header.split('\t');
  if (fields.includes('name=value') || fields.some(field => field.endsWith('[]'))) {
    throw new SyntaxError('Expected a plain table header.');
  }
  const normalized = rows.map(row => expandRow(row.split('\t'), fields)
    .map((cell, index) => normalizeCell(cell, index === 0 && fields[0] === 'id')).join('\t'));
  return [count, header, ...normalized].join('\n');
}

function isRecord(row: JsonValue): row is JsonObject {
  return row !== null && typeof row === 'object' && !Array.isArray(row);
}

export function readTerset(text: string): Records {
  if (!/^\[\d+\]\n/.test(text)) throw new SyntaxError('Expected a Terset list table.');
  let value: JsonRoot;
  try {
    value = decode(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    value = decode(normalizeTable(text));
  }
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new SyntaxError('Expected an array of records.');
  }
  return value;
}
