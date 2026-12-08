import { MAX_HEADER_SEGMENTS, NAMED_MARKER, keyText, matchEntry, object, simpleSegment, utf8Bytes } from "./entry-syntax.ts";
import { isHoisted, type ColumnModifier } from "./compact-decode.ts";
import { chooseColumnModifier, encodeModifiedCell, formatModifier } from "./compact-encode.ts";
import { headerOrder } from "./header-order.ts";
import type { JsonObject, JsonValue, LegacyFormat } from "./terset.ts";

const MIN_MIXED_SAVINGS_BYTES = 256;

// Under /u, this surrogate range matches only unpaired code units. Paired
// astral text stays bare; lone surrogates need JSON escapes for UTF-8 safety.
const TROUBLE = /[\u0000-\u001f\u007f\u0085\u2028\u2029\ud800-\udfff]/u;

export function safeId(text: string): boolean {
  const len = text.length;
  if (len === 0) return false;
  const first = text.charCodeAt(0);
  const last = text.charCodeAt(len - 1);
  if (first <= 0x20 || last <= 0x20 || first >= 0x7f || last >= 0x7f) {
    if (text.trim() !== text) return false;
  }
  return !TROUBLE.test(text);
}

type WriteCell = (value: JsonValue) => string;
interface Column { path: string[]; values: Map<number, JsonValue>; nullableParentDepth?: number | undefined; sparseFlatten?: boolean | undefined }
interface TableText { bytes: number; parts: string }
export interface TablePlan {
  headings: string[];
  named: boolean;
  rows: string[];
  breakRows: Set<number>;
  splitBytes: number | undefined;
  /** Maps each index in `headings` to its active cell position in row lines, or -1 if hoisted. */
  activePositions: number[];
  trimTrailing: boolean;
}

function sameKeys(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function flatten(column: Column, minPresent: number, allowNullable = false): Column[] {
  if (column.values.size < minPresent) return [column];
  if (column.path.length >= MAX_HEADER_SEGMENTS || !column.path.every(simpleSegment)) return [column];
  let first: JsonObject | undefined;
  let hasNull = false;
  for (const value of column.values.values()) {
    if (object(value)) {
      if (first === undefined) first = value;
    } else if (allowNullable && value === null) {
      hasNull = true;
    } else {
      return [column];
    }
  }
  if (first === undefined) return [column];
  let keys = Object.keys(first);
  if (!keys.length || !keys.every(simpleSegment)) return [column];
  const objects = new Map<number, JsonObject>();
  const nullRows: number[] = [];
  let uniform = true;
  for (const [index, value] of column.values) {
    if (value === null) {
      nullRows.push(index);
      continue;
    }
    if (!object(value)) return [column];
    const rowKeys = Object.keys(value);
    if (!rowKeys.length) return [column];
    if (uniform && !sameKeys(keys, rowKeys)) {
      if (!allowNullable) return [column];
      uniform = false;
    }
    objects.set(index, value);
  }
  if (objects.size < minPresent) return [column];
  if (!uniform) {
    if (objects.size < 3) return [column];
    const merged = headerOrder([...objects.values()]);
    if (!merged?.length || !merged.every(simpleSegment)) return [column];
    keys = merged;
  }
  const firstKey = keys[0]!;
  if (hasNull) {
    // Only allow nullable flattening if no real object has null in its first subfield,
    // and no deeper ancestor is already nullable.
    if (column.nullableParentDepth !== undefined) return [column];
    for (const obj of objects.values()) {
      if (obj[firstKey] === null) return [column];
    }
  }
  const nullableDepth = hasNull ? column.path.length - 1 : column.nullableParentDepth;
  return keys.flatMap((key, keyIndex) => {
    const childValues = new Map<number, JsonValue>();
    for (const [index, value] of objects) {
      if (Object.hasOwn(value, key)) childValues.set(index, value[key]!);
    }
    if (hasNull && keyIndex === 0) {
      for (const index of nullRows) childValues.set(index, null);
    }
    // If parent was nullable, only the very first leaf carries the `?` marker and never flattens further with null
    const subCol: Column = {
      path: [...column.path, key],
      values: childValues,
      nullableParentDepth: keyIndex === 0 ? nullableDepth : undefined,
      sparseFlatten: !uniform || column.sparseFlatten,
    };
    return flatten(subCol, minPresent, allowNullable && !hasNull);
  });
}

function columnHeading(column: Column, typedId: boolean): string {
  if (column.path.length > 1) {
    if (column.nullableParentDepth !== undefined) {
      return column.path.map((seg, i) => i === column.nullableParentDepth ? `${seg}?` : seg).join(".");
    }
    return column.path.join(".");
  }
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
  const base = keyed ? "@key".length + entryKeys.reduce((bytes, key) => bytes + 1 + utf8Bytes(key), 0) : -1;
  const markerBytes = 1 + NAMED_MARKER.length;
  const emptyRows = !keyed && firstSparse === 0 ? rows.filter(row => !Object.keys(row).length).length : 0;
  const named = fields.slice(firstSparse).map((field, index) => {
    const nameBytes = utf8Bytes(namedKey(field)) + 2; // Tab and equals sign.
    let bytes = 0;
    for (const value of values[firstSparse + index]!.values()) bytes += nameBytes + utf8Bytes(writeCell(value));
    return bytes;
  });
  const columnBytes = (column: Column, leading: boolean, rawId: boolean, lone: boolean): number => {
    let bytes = 1 + utf8Bytes(columnHeading(column, leading && !keyed && column.path[0] === "id" && !rawId)) + rows.length;
    for (const value of column.values.values()) bytes += utf8Bytes(positionalCell(value, rawId, lone, writeCell));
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

export interface Compact16Stats {
  used16: boolean;
  savedBytes: number;
  /** Format 1.7 column choices: majority defaults and ISO packing. */
  profile17?: boolean;
}

export function table(rows: JsonObject[], format: LegacyFormat, entryKeys: string[], maxBytes: number, writeCell: WriteCell,
  compact16 = false, stats?: Compact16Stats): TableText | null {
  const plan = planTable(rows, format, entryKeys, maxBytes, writeCell, false, compact16, undefined, stats);
  if (!plan) return null;
  const parts = [tableHeader(plan.headings, plan.named), ...plan.rows].join("\n");
  const actualBytes = utf8Bytes(parts);
  if (compact16 && plan.breakRows.size > 0 && plan.splitBytes !== undefined && actualBytes !== plan.splitBytes && stats) {
    stats.used16 = true;
  }
  // Keep table and path selection on the 1.3 byte counts for legacy formats; 1.6 uses actual compact bytes.
  return { bytes: compact16 ? actualBytes : (plan.splitBytes ?? actualBytes), parts };
}

export function tableHeader(headings: string[], named: boolean): string {
  return (named ? [...headings, NAMED_MARKER] : headings).join("\t");
}

export function planTable(rows: JsonObject[], format: LegacyFormat, entryKeys: string[], maxBytes: number,
  writeCell: WriteCell, allowSingleton = false, compact16 = false, skipModifierFields?: ReadonlySet<string>, stats?: Compact16Stats): TablePlan | null {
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
    return flatten(column, sparse ? 2 : rows.length, compact16);
  });
  const first = groups[0]?.[0];
  const ids = !keyed && first?.path.length === 1 && fields[0] === "id"
    && rows.every(row => Object.keys(row)[0] === "id" && typeof row.id === "string" && safeId(row.id));
  const loneIds = ids && [...first.values.values()].every(value => typeof value === "string" && !matchEntry(value));
  let splitBytes: number | undefined;
  if (sparse && firstSparse >= 0) {
    const best = sparseSplit(rows, groups, values, fields, firstSparse, entryKeys, ids, loneIds, writeCell);
    if (!compact16 && best.bytes >= maxBytes) return null;
    split = best.split;
    splitBytes = best.bytes;
  }
  let columns = groups.slice(0, split).flat();
  const breakRows = new Set<number>();
  let widestBreak = 0;
  if (format === "1.4" && !keyed && columns.length >= 4 && firstSparse === 0
    && !columns.some(column => column.nullableParentDepth !== undefined)) {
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

  // Format 1.6 column modifiers (skipped on break-row tables and proposed child columns).
  const modifiers: ColumnModifier[] = columns.map((column, index) => {
    if (!compact16 || breakRows.size > 0) return { kind: "none" };
    if (column.path.length === 1 && skipModifierFields?.has(column.path[0]!)) return { kind: "none" };
    if (column.nullableParentDepth !== undefined) return { kind: "none" };
    const isRawId = index === 0 && ids;
    return chooseColumnModifier(column.values, rows.length, writeCell, isRawId, true, undefined, stats?.profile17);
  });

  // Count active (non-hoisted) columns for lone-column lookalike check.
  const activeCount = modifiers.reduce((n, m) => n + (isHoisted(m) ? 0 : 1), 0);
  const lone = !keyed && activeCount === 1;
  // Re-evaluate template modifier if lone changed and a lone template needs matchEntry quoting
  if (compact16 && lone) {
    for (let i = 0; i < columns.length; i++) {
      if (!isHoisted(modifiers[i]!) && modifiers[i]!.kind === "template") {
        const isRawId = i === 0 && ids;
        modifiers[i] = chooseColumnModifier(columns[i]!.values, rows.length, writeCell, isRawId, true, text => matchEntry(text) !== null, stats?.profile17);
      }
    }
  }

  const rawIds = (lone ? loneIds : ids) && modifiers[0]?.kind === "none";
  const baseHeadings = columns.map((column, index) => {
    const isTypedId = index === 0 && !keyed && fields[0] === "id" && !rawIds && modifiers[0]?.kind === "none";
    return columnHeading(column, isTypedId);
  });
  const headings = baseHeadings.map((heading, index) => heading + formatModifier(modifiers[index]!));
  if (breakRows.size === 0 && split === fields.length && headings.at(-1) === NAMED_MARKER) {
    modifiers[columns.length - 1] = { kind: "none" };
    headings[headings.length - 1] = baseHeadings[baseHeadings.length - 1]!;
  }
  const labels = breakRows.size ? columns.map((column, index) => {
    if (index === 0) return undefined;
    const prefix = baseHeadings[index]! + "=";
    let numeric = true;
    for (const [row, value] of column.values) {
      if (breakRows.has(row)) return prefix;
      if (typeof value !== "number") numeric = false;
    }
    return numeric ? prefix : undefined;
  }) : [];

  const activePositions: number[] = [];
  let nextActive = keyed ? 1 : 0;
  if (keyed) {
    headings.unshift("@key");
    activePositions.push(0);
  }
  for (let i = 0; i < columns.length; i++) {
    if (isHoisted(modifiers[i]!)) activePositions.push(-1);
    else activePositions.push(nextActive++);
  }

  // A name is one field, never a path, so dotted names need quotes.
  const names = new Map(fields.slice(split).map(field => [field, namedKey(field)]));
  const named = breakRows.size > 0 || split < fields.length;
  const hasSparseFlatten = compact16 && columns.some(c => c.sparseFlatten);
  const hasMod = compact16 && (modifiers.some(m => m.kind !== "none") || columns.some(c => c.nullableParentDepth !== undefined));
  if ((hasMod || hasSparseFlatten) && stats) {
    stats.used16 = true;
    const modCount = modifiers.reduce((n, m) => n + (m.kind !== "none" ? 1 : 0), 0);
    if (modCount > 0) {
      stats.savedBytes += modCount * rows.length;
    }
  }
  const trimTrailing = hasMod && !named;
  const loneCheck = lone ? (text: string) => matchEntry(text) !== null : undefined;
  const lines: string[] = [];
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!;
    if (breakRows.has(index)) {
      lines.push(Object.entries(row).map(([key, value]) => namedKey(key) + "=" + writeCell(value)).join("\t"));
      continue;
    }
    const cells: string[] = [];
    if (keyed) cells.push(entryKeys[index]!);
    for (let position = 0; position < columns.length; position++) {
      const mod = modifiers[position]!;
      if (isHoisted(mod)) continue;
      const column = columns[position]!;
      const value = column.values.get(index);
      if (value === undefined) {
        cells.push("");
        continue;
      }
      if (mod.kind !== "none") {
        cells.push(encodeModifiedCell(value, mod, writeCell, loneCheck));
        continue;
      }
      const raw = positionalCell(value, position === 0 && rawIds, lone, writeCell);
      const label = labels[position];
      if (label !== undefined) {
        cells.push(label + raw);
        continue;
      }
      if (breakRows.size && typeof value === "string" && raw.startsWith(baseHeadings[position]! + "=")) {
        cells.push(JSON.stringify(value));
        continue;
      }
      cells.push(raw);
    }
    if (names.size) {
      for (const [key, value] of Object.entries(row)) {
        const name = names.get(key);
        if (name !== undefined) cells.push(`${name}=${writeCell(value)}`);
      }
    }
    if (trimTrailing) {
      while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
    }
    lines.push(cells.join("\t"));
  }
  return { headings, named, rows: lines, breakRows,
    splitBytes: breakRows.size ? splitBytes : undefined, activePositions, trimTrailing };
}
