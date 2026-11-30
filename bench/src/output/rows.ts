import { END_LINE } from './freeze.ts';
import type { Column, Records } from './schema.ts';

type Cell = string | number | boolean;
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

function readCell(cell: string, type: Column['type'], location: string): Cell {
  if (cell.startsWith('"')) {
    let value: unknown;
    try { value = JSON.parse(cell) as unknown; } catch { throw new Error(location); }
    if (typeof value === 'string') return value;
  } else if (type === 'string') {
    return cell;
  } else if (type === 'boolean') {
    if (cell === 'true' || cell === 'false') return cell === 'true';
  } else if (NUMBER.test(cell) && Number.isFinite(Number(cell))) {
    return Number(cell);
  }
  throw new Error(location);
}

export function readRows(text: string, columns: readonly Column[]): Records {
  let lines = text.split(/\r?\n/).filter(line => line.trim() !== '' || line.includes('\t'));
  if (/^```[\w-]*$/.test(lines[0]?.trim() ?? '') && lines.at(-1)?.trim() === '```') {
    lines = lines.slice(1, -1);
  }
  if (lines.at(-1)?.trimEnd() !== END_LINE) throw new Error(`Missing ${END_LINE} end line`);
  return lines.slice(0, -1).map((line, rowIndex) => {
    if (line.trimEnd() === END_LINE) throw new Error(`Unexpected ${END_LINE} before the last line`);
    const cells = line.split('\t');
    if (cells.length !== columns.length) {
      throw new Error(`Row ${rowIndex + 1} has ${cells.length} cells; expected ${columns.length}`);
    }
    const record = new Map<string, Cell | Map<string, Cell>>();
    for (const [index, cell] of cells.entries()) {
      if (cell === '') continue;
      const column = columns[index];
      if (!column) throw new Error('Missing column definition');
      const { path, type } = column;
      const value = readCell(cell, type, `Row ${rowIndex + 1} has an invalid ${path} cell`);
      const dot = path.indexOf('.');
      if (dot < 0) {
        record.set(path, value);
      } else {
        const key = path.slice(0, dot);
        const nested = record.get(key) ?? new Map<string, Cell>();
        if (!(nested instanceof Map)) throw new Error(`Conflicting column path ${path}`);
        nested.set(path.slice(dot + 1), value);
        record.set(key, nested);
      }
    }
    return Object.fromEntries([...record].map(([key, value]) =>
      [key, value instanceof Map ? Object.fromEntries(value) : value]));
  });
}

export function writeRows(records: Records, columns: readonly Column[]): string {
  const rows = records.map(record => columns.map(({ path }) => {
    const dot = path.indexOf('.');
    let value = record[path];
    if (dot >= 0) {
      const object = record[path.slice(0, dot)];
      if (object && typeof object === 'object' && !Array.isArray(object)) value = object[path.slice(dot + 1)];
    }
    if (value === undefined) return '';
    if (typeof value === 'string' && value.length && !/["\t\r\n]/.test(value) && !NUMBER.test(value)) return value;
    return JSON.stringify(value);
  }).join('\t'));
  return [...rows, END_LINE].join('\n');
}
