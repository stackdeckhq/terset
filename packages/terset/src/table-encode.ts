import { MAX_HEADER_SEGMENTS, NAMED_MARKER, keyText, matchEntry, object, simpleSegment } from "./entry-syntax.ts";
import { headerOrder } from "./header-order.ts";
import type { JsonObject, JsonValue, LegacyFormat } from "./terset.ts";

const MIN_MIXED_SAVINGS_BYTES = 256;
const utf8 = new TextEncoder();

// Under /u, this surrogate range matches only unpaired code units. Paired
// astral text stays bare; lone surrogates need JSON escapes for UTF-8 safety.
const TROUBLE = /[\u0000-\u001f\u007f\u0085\u2028\u2029\ud800-\udfff]/u;

export function safeId(text: string): boolean {
  return text.length > 0 && text.trim() === text && !TROUBLE.test(text);
}

type WriteCell = (value: JsonValue) => string;
interface Column { path: string[]; values: Map<number, JsonValue> }
interface TableText { bytes: number; parts: string }
interface TablePlan {
  headings: string[];
  named: boolean;
  rows: string[];
  breakRows: Set<number>;
  splitBytes: number | undefined;
}

function flatten(column: Column, minPresent: number): Column[] {
  if (column.values.size < minPresent) return [column];
  const first = column.values.values().next().value;
  if (column.path.length >= MAX_HEADER_SEGMENTS || !column.path.every(simpleSegment) || !object(first)) return [column];
  const keys = Object.keys(first);
  if (!keys.length || !keys.every(simpleSegment)) return [column];
  const signature = JSON.stringify(keys);
  const objects = new Map<number, JsonObject>();
  for (const [index, value] of column.values) {
    if (!object(value) || JSON.stringify(Object.keys(value)) !== signature) return [column];
    objects.set(index, value);
  }
  return keys.flatMap(key => flatten({
    path: [...column.path, key],
    values: new Map(Array.from(objects, ([index, value]) => [index, value[key]!])),
  }, minPresent));
}

function columnHeading(column: Column, typedId: boolean): string {
  if (column.path.length > 1) return column.path.join(".");
  const field = column.path[0]!;
  return typedId || field.includes(".") ? JSON.stringify(field) : keyText(field);
}

function positionalCell(value: JsonValue, id: boolean, lone: boolean, writeCell: WriteCell): string {
  if (typeof value === "string") {
    if (id) return value;
    if (lone && matchEntry(value)) return JSON.stringify(value);
  }
  return writeCell(value);
}

function namedKey(field: string): string {
  return simpleSegment(field) ? field : JSON.stringify(field);
}

function sparseSplit(rows: JsonObject[], groups: Column[][], values: Map<number, JsonValue>[], fields: string[],
  firstSparse: number, entryKeys: string[], ids: boolean, loneIds: boolean, writeCell: WriteCell): { split: number; bytes: number } {
  const keyed = entryKeys.length > 0;
  // Count a tab with each cell. Removing the leading tab on each nonempty
  // line cancels the row LFs and leaves one extra tab on the header.
  const base = keyed ? "@key".length + entryKeys.reduce((bytes, key) => bytes + 1 + utf8.encode(key).length, 0) : -1;
  const markerBytes = 1 + NAMED_MARKER.length;
  const emptyRows = !keyed && firstSparse === 0 ? rows.filter(row => !Object.keys(row).length).length : 0;
  const named = fields.slice(firstSparse).map((field, index) => {
    const nameBytes = utf8.encode(namedKey(field)).length + 2; // Tab and equals sign.
    let bytes = 0;
    for (const value of values[firstSparse + index]!.values()) bytes += nameBytes + utf8.encode(writeCell(value)).length;
    return bytes;
  });
  const columnBytes = (column: Column, leading: boolean, rawId: boolean, lone: boolean): number => {
    let bytes = 1 + utf8.encode(columnHeading(column, leading && !keyed && column.path[0] === "id" && !rawId)).length + rows.length;
    for (const value of column.values.values()) bytes += utf8.encode(positionalCell(value, rawId, lone, writeCell)).length;
    return bytes;
  };
  const first = groups[0]!;
  const lone = !keyed && first.length === 1;
  const position = groups.map((group, index) => group.reduce((bytes, column, columnIndex) => {
    const leading = index === 0 && columnIndex === 0;
    return bytes + columnBytes(column, leading, leading && ids, false);
  }, 0));
  const loneAdjustment = lone && firstSparse <= 1 ? columnBytes(first[0]!, true, loneIds, true) - position[0]! : 0;
  let namedBytes = named.reduce((sum, bytes) => sum + bytes, 0);
  let positionalBytes = position.slice(0, firstSparse).reduce((sum, bytes) => sum + bytes, 0);
  let legacyBytes = 0;
  let best = { split: firstSparse, bytes: Infinity };
  for (let split = firstSparse; split <= fields.length; split++) {
    const adjustment = split === 0 ? emptyRows : split === 1 ? loneAdjustment : 0;
    const marker = split < fields.length ? markerBytes : 0;
    const bytes = base + positionalBytes + namedBytes + marker + adjustment;
    if (split === firstSparse) legacyBytes = bytes;
    // A mixed table needs both the empty-cell and named-cell rules.
    const mixed = split > firstSparse && split < fields.length;
    if (bytes < best.bytes && (!mixed || legacyBytes - bytes >= MIN_MIXED_SAVINGS_BYTES)) best = { split, bytes };
    positionalBytes += position[split] ?? 0;
    namedBytes -= named[split - firstSparse] ?? 0;
  }
  return best;
}

export function table(rows: JsonObject[], format: LegacyFormat, entryKeys: string[], maxBytes: number, writeCell: WriteCell): TableText | null {
  const plan = planTable(rows, format, entryKeys, maxBytes, writeCell);
  if (!plan) return null;
  const parts = [tableHeader(plan.headings, plan.named), ...plan.rows].join("\n");
  // Keep table and path selection on the 1.3 byte counts.
  return { bytes: plan.splitBytes ?? utf8.encode(parts).length, parts };
}

export function tableHeader(headings: string[], named: boolean): string {
  return (named ? [...headings, NAMED_MARKER] : headings).join("\t");
}

export function planTable(rows: JsonObject[], format: LegacyFormat, entryKeys: string[], maxBytes: number,
  writeCell: WriteCell, allowSingleton = false): TablePlan | null {
  const fields = allowSingleton && rows.length === 1 ? Object.keys(rows[0]!) : headerOrder(rows);
  if (!fields?.length) return null;
  const keyed = entryKeys.length > 0;
  const sparse = format === "1.3" || format === "1.4";
  // Keep only present values so measuring a wide sparse table does not
  // allocate or visit the full grid of potential cells.
  const byField = new Map(fields.map(field => [field, new Map<number, JsonValue>()]));
  for (const [index, row] of rows.entries()) {
    for (const [key, value] of Object.entries(row)) byField.get(key)!.set(index, value);
  }
  const values = [...byField.values()];
  const firstSparse = format === "1.0" ? -1 : values.findIndex(column => column.size < rows.length);
  let split = firstSparse < 0 ? fields.length : firstSparse;
  if (!sparse && split === fields.length && rows.length * (fields.length - 1) >= maxBytes) return null;
  const groups = fields.slice(0, sparse ? fields.length : split).map((field, index) => {
    const column = { path: [field], values: values[index]! };
    return flatten(column, sparse ? 2 : rows.length);
  });
  const first = groups[0]?.[0];
  const ids = !keyed && first?.path.length === 1 && fields[0] === "id"
    && rows.every(row => Object.keys(row)[0] === "id" && typeof row.id === "string" && safeId(row.id));
  const loneIds = ids && [...first.values.values()].every(value => typeof value === "string" && !matchEntry(value));
  let splitBytes: number | undefined;
  if (sparse && firstSparse >= 0) {
    const best = sparseSplit(rows, groups, values, fields, firstSparse, entryKeys, ids, loneIds, writeCell);
    if (best.bytes >= maxBytes) return null;
    split = best.split;
    splitBytes = best.bytes;
  }
  let columns = groups.slice(0, split).flat();
  const breakRows = new Set<number>();
  let widestBreak = 0;
  if (format === "1.4" && !keyed && columns.length >= 4 && firstSparse === 0) {
    for (const [index, row] of rows.entries()) {
      if (columns[0]!.values.has(index)) continue;
      const size = Object.keys(row).length;
      if (size === 0 || size >= columns.length) continue;
      const filled = columns.filter(column => column.values.has(index)).length;
      if (filled * 2 < columns.length) {
        breakRows.add(index);
        widestBreak = Math.max(widestBreak, size);
      }
    }
  }
  if (breakRows.size) {
    const live = columns.filter(column => {
      for (const index of column.values.keys()) if (!breakRows.has(index)) return true;
      return false;
    });
    if (live.length > widestBreak) columns = live;
  }
  const lone = !keyed && columns.length === 1;
  const rawIds = lone ? loneIds : ids;
  const headings = columns.map((column, index) => columnHeading(column, index === 0 && !keyed && fields[0] === "id" && !rawIds));
  const labels = breakRows.size ? columns.map((column, index) => {
    if (index === 0) return undefined;
    const prefix = headings[index]! + "=";
    let numeric = true;
    for (const [row, value] of column.values) {
      if (breakRows.has(row)) return prefix;
      if (typeof value !== "number") numeric = false;
    }
    return numeric ? prefix : undefined;
  }) : [];
  if (keyed) headings.unshift("@key");
  // A name is one field, never a path, so dotted names need quotes.
  const names = new Map(fields.slice(split).map(field => [field, namedKey(field)]));
  const lines: string[] = [];
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!;
    if (breakRows.has(index)) {
      lines.push(Object.entries(row).map(([key, value]) => namedKey(key) + "=" + writeCell(value)).join("\t"));
      continue;
    }
    const cells = columns.map((column, position) => {
      const value = column.values.get(index);
      if (value === undefined) return "";
      const raw = positionalCell(value, position === 0 && rawIds, lone, writeCell);
      const label = labels[position];
      if (label !== undefined) return label + raw;
      if (breakRows.size && typeof value === "string" && raw.startsWith(headings[position]! + "=")) {
        return JSON.stringify(value);
      }
      return raw;
    });
    if (names.size) {
      for (const [key, value] of Object.entries(row)) {
        const name = names.get(key);
        if (name !== undefined) cells.push(`${name}=${writeCell(value)}`);
      }
    }
    if (keyed) cells.unshift(entryKeys[index]!);
    lines.push(cells.join("\t"));
  }
  return { headings, named: breakRows.size > 0 || split < fields.length, rows: lines, breakRows,
    splitBytes: breakRows.size ? splitBytes : undefined };
}
