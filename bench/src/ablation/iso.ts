import { readCell } from '../../../packages/terset/src/cell-syntax.ts';
import { applyTemplate, decodeTemplateInner } from '../../../packages/terset/src/compact-decode.ts';
import type { ColumnModifier } from '../../../packages/terset/src/compact-decode.ts';
import { activeColumns, mapDocument } from './document.ts';
import type { PlainTable } from './document.ts';
import { countTokens } from './tokens.ts';

const MARKER = '@iso:';
const ISO = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/u;
const MASK = /^[#T:Z.+|"-]+$/u;

export const ISO_RULES = '@iso:N=mask expands digits into # slots in tab cell N (1-based) before applying its column rules.';

function isoMask(raw: string, mod: ColumnModifier): string | undefined {
  const value = mod.kind === 'template' ? applyTemplate(mod, decodeTemplateInner(raw)) : readCell(raw);
  if (typeof value !== 'string' || !ISO.test(value) || Number.isNaN(Date.parse(value))) return undefined;
  const mask = raw.replace(/\d/gu, '#');
  return MASK.test(mask) && mask.includes('#') && /[^#]/u.test(mask) ? mask : undefined;
}

function packTable(table: PlainTable): PlainTable {
  const columns = activeColumns(table);
  const cells = table.rows.map(row => row.split('\t'));
  let header = table.header;
  let rows = table.rows;
  for (const [index, { modifier }] of columns.entries()) {
    const position = index + (table.keyed ? 1 : 0);
    const values = cells.flatMap(row => row[position] ? [row[position]] : []);
    const first = values[0];
    if (first === undefined) continue;
    const mask = isoMask(first, modifier);
    if (mask === undefined || !values.every(raw => isoMask(raw, modifier) === mask)) continue;
    const nextHeader = `${header}\t${MARKER}${position + 1}=${mask}`;
    const nextRows = cells.map(row => row.map((raw, col) => position === col ? raw.replace(/\D/gu, '') : raw).join('\t'));
    if (countTokens([nextHeader, ...nextRows].join('\n')) >= countTokens([header, ...rows].join('\n'))) continue;
    header = nextHeader;
    rows = nextRows;
    for (const row of cells) {
      const raw = row[position];
      if (raw !== undefined) row[position] = raw.replace(/\D/gu, '');
    }
  }
  return { ...table, header, rows };
}

function unpackTable(table: PlainTable): PlainTable {
  const fields = table.header.split('\t');
  const firstMask = fields.findIndex(field => field.startsWith(MARKER));
  if (firstMask < 0) return table;
  const masks = new Map<number, { mask: string; digits: number }>();
  for (const field of fields.slice(firstMask)) {
    const match = /^@iso:([1-9]\d*)=(.+)$/u.exec(field);
    const position = Number(match?.[1]) - 1;
    const mask = match?.[2];
    if (mask === undefined || !Number.isSafeInteger(position) || !MASK.test(mask) || masks.has(position)) {
      throw new SyntaxError('Invalid ISO mask');
    }
    masks.set(position, { mask, digits: mask.replace(/[^#]/gu, '').length });
  }
  const rows = table.rows.map(row => row.split('\t').map((raw, col) => {
    const spec = masks.get(col);
    if (!raw || spec === undefined) return raw;
    if (raw.length !== spec.digits || !/^\d+$/u.test(raw)) throw new SyntaxError('Invalid packed ISO digits');
    let digit = 0;
    return spec.mask.replace(/#/gu, () => raw.charAt(digit++));
  }).join('\t'));
  return { ...table, header: fields.slice(0, firstMask).join('\t'), rows };
}

export function mapIso(text: string, direction: 'encode' | 'decode'): string {
  return mapDocument(text, { table: direction === 'encode' ? packTable : unpackTable });
}
