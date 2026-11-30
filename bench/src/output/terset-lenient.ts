import { decode, encode } from '@stackdeck/terset';
import type { JsonObject, JsonRoot, JsonValue } from '@stackdeck/terset';
import type { Records } from './schema.ts';

const NAMED_CELL = /^("(?:[^"\\]|\\.)*"|[\w.-]+)=(.+)$/;

// Cells past the header width must be name=value. Their names become new
// columns, in the order the answer first uses them.
function namedExtras(rows: string[][], header: string[]): string[] {
  const extras: string[] = [];
  for (const cell of rows.flatMap(cells => cells.slice(header.length))) {
    const name = NAMED_CELL.exec(cell)?.[1];
    if (name === undefined || header.includes(name)) throw new SyntaxError('Wrong cell count.');
    if (!extras.includes(name)) extras.push(name);
  }
  return extras;
}

// `width` is the header width the answer wrote. `fields` also holds the extras.
function expandRow(cells: string[], fields: string[], width: number): string[] {
  if (cells.length === width && fields.length === width) return cells;
  // A short row may name its remaining fields, or leave its last cells out.
  const named = cells.length < width ? cells.findIndex(cell => NAMED_CELL.test(cell)) : width;
  const firstNamed = named < 0 ? cells.length : named;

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
  const [count, headerLine, ...lines] = text.split('\n');
  if (!count || !headerLine || Number(count.slice(1, -1)) !== lines.length) throw new SyntaxError('Row count mismatch.');
  const header = headerLine.split('\t');
  if (header.includes('name=value') || header.some(field => field.endsWith('[]'))) {
    throw new SyntaxError('Expected a plain table header.');
  }
  const rows = lines.map(line => line.split('\t'));
  const fields = [...header, ...namedExtras(rows, header)];
  const normalized = rows.map(cells => expandRow(cells, fields, header.length)
    .map((cell, index) => normalizeCell(cell, index === 0 && fields[0] === 'id')).join('\t'));
  return [count, fields.join('\t'), ...normalized].join('\n');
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
