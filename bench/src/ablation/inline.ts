import type { JsonRoot, JsonValue } from '@stackdeck/terset';
import { mapDocument, parseJsonRoot } from './document.ts';

const WORD = /^[A-Za-z_$][A-Za-z0-9_$./@+-]*(?: [A-Za-z0-9_$./@+-]+)*$/u;
const SCALAR = /^(?:true|false|null)$/u;
const TOKEN = /"(?:[^"\\]|\\.)*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?|[A-Za-z_$][A-Za-z0-9_$./@+-]*(?: [A-Za-z0-9_$./@+-]+)*/giu;
const NAME_VALUE = /^(?:"(?:[^"\\]|\\.)*"|[A-Za-z_$][\w.$?-]*)=/u;
const FRAME = /^@+[[{]/u;

export const INLINE_RULES = 'In @{…} and @[…], bare keys and words are strings. JSON scalars and quoted text keep their types. An extra @ escapes a frame.';

function bareValue(value: string): string {
  return WORD.test(value) && !SCALAR.test(value) ? value : JSON.stringify(value);
}

function serialize(value: JsonValue): string {
  if (Array.isArray(value)) return '[' + value.map(serialize).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.entries(value).map(([key, child]) => bareValue(key) + ':' + serialize(child)).join(',') + '}';
  }
  return typeof value === 'string' ? bareValue(value) : JSON.stringify(value);
}

function frame(value: string): string {
  if (FRAME.test(value)) return '@' + value;
  if (!value.startsWith('{') && !value.startsWith('[')) return value;
  let parsed: JsonRoot;
  try {
    parsed = parseJsonRoot(value);
  } catch {
    return value;
  }
  if (JSON.stringify(parsed) !== value) return value;
  const packed = '@' + serialize(parsed);
  return packed.length < value.length ? packed : value;
}

function unframe(value: string): string {
  if (!FRAME.test(value)) return value;
  if (value.startsWith('@@')) return value.slice(1);
  const json = value.slice(1).replace(TOKEN, token =>
    /^[A-Za-z_$]/u.test(token) && !SCALAR.test(token) ? JSON.stringify(token) : token);
  return JSON.stringify(parseJsonRoot(json));
}

export function mapInline(text: string, direction: 'encode' | 'decode'): string {
  const map = direction === 'encode' ? frame : unframe;
  return mapDocument(text, {
    array: map,
    scalar: (line, start) => line.slice(0, start) + map(line.slice(start)),
    table: table => ({
      ...table,
      rows: table.rows.map(row => row.split('\t').map((cell, position) => {
        if (position === 0 && table.keyed) return cell;
        const start = NAME_VALUE.exec(cell)?.[0].length ?? 0;
        return cell.slice(0, start) + map(cell.slice(start));
      }).join('\t')),
    }),
  });
}
