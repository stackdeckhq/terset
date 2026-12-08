// A reference Log version 1 implementation written from SPEC.md "Log".
// The package has no Log runtime yet, so the conformance test runs every
// fixture through this oracle. It checks in the frozen order: framing,
// then the header and schema, then each row (width, cells, canonical
// bytes) before the next row.
import { readRows } from "../../src/index.ts";
import type { JsonObject, JsonValue, WriteColumn } from "../../src/index.ts";

export const LOG_ERRORS = ["empty", "line-ending", "unterminated", "header", "schema", "width", "cell", "canonical", "record", "answer", "argument"] as const;
export type LogErrorCode = (typeof LOG_ERRORS)[number];

export class LogError extends Error {
  readonly code: LogErrorCode;
  constructor(code: LogErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

export interface LogOptions { readonly trimTrailingTabs: boolean; readonly shortBooleans: boolean }
export interface Log { readonly header: string; readonly columns: WriteColumn[]; readonly options: LogOptions; readonly rows: string[]; readonly records: JsonObject[] }

const fail = (code: LogErrorCode, message: string): never => {
  throw new LogError(code, message);
};

const MARKER = /^@log(?::(trim(?:,bool01)?|bool01))?$/;
const COLUMN_HEAD = /^([A-Za-z_$][A-Za-z0-9_$-]*(?:\.[A-Za-z_$][A-Za-z0-9_$-]*)?):(string|number|boolean)(\?)?/;
const PATH = /^[A-Za-z_$][A-Za-z0-9_$-]*(?:\.[A-Za-z_$][A-Za-z0-9_$-]*)?$/;
const NUMBER_CELL = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
const RESERVED_ROW = /^(?:END_ROWS|---|```[A-Za-z0-9_-]*)$/;
const EDGE_CODES = [0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff];
const isEdge = (char: string | undefined): boolean => char !== undefined && EDGE_CODES.includes(char.codePointAt(0) ?? -1);
const COLUMN_KEYS = ["path", "type", "default", "prefix", "suffix", "nullable"];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function troublesome(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || code === 0x85 || code === 0x2028 || code === 0x2029 || (code >= 0xd800 && code <= 0xdfff)) return true;
  }
  return false;
}
function wellFormed(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0xd800 && code <= 0xdfff) return false;
  }
  return true;
}
const bareValue = (value: string): boolean => value !== "" && !value.startsWith('"') && !troublesome(value) && !isEdge(value[0]) && !isEdge(value.at(-1)) && !/[*=]/.test(value);
const headerValue = (value: string): string => (bareValue(value) ? value : JSON.stringify(value));

function columnSpec(column: WriteColumn): string {
  let spec = `${column.path}:${column.type}${column.nullable === true ? "?" : ""}`;
  const prefix = column.prefix ?? "";
  const suffix = column.suffix ?? "";
  if (prefix || suffix) spec += `~${prefix && headerValue(prefix)}*${suffix && headerValue(suffix)}`;
  if (column.default !== undefined) spec += `=${typeof column.default === "string" ? headerValue(column.default) : String(column.default)}`;
  return spec;
}
export function headerLine(columns: readonly WriteColumn[], options: LogOptions): string {
  const flags = [options.trimTrailingTabs ? "trim" : "", options.shortBooleans ? "bool01" : ""].filter(Boolean);
  return [...columns.map(columnSpec), flags.length ? `@log:${flags.join(",")}` : "@log"].join("\t");
}

function checkSchema(columns: readonly WriteColumn[], code: LogErrorCode): void {
  const flat = new Set<string>();
  const parents = new Set<string>();
  const paths = new Set<string>();
  for (const { path } of columns) {
    if (paths.has(path)) fail(code, `duplicate path ${path}`);
    paths.add(path);
    const [root = "", child] = path.split(".");
    if (child === undefined ? parents.has(root) : flat.has(root)) fail(code, `${root} is both a field and a parent`);
    (child === undefined ? flat : parents).add(root);
  }
}

// Header parsing: read each modifier, then require that the canonical
// spelling of the parsed column is the cell itself.
function parseColumn(cell: string): WriteColumn {
  const head = COLUMN_HEAD.exec(cell) ?? fail("header", `bad column ${JSON.stringify(cell)}`);
  const [whole, path = "", typeWord = "", nullable] = head;
  const type = typeWord as WriteColumn["type"];
  let pos = whole.length;
  const readValue = (stops: string): string => {
    const start = pos;
    if (cell[pos] === '"') {
      pos += 1;
      while (pos < cell.length && cell[pos] !== '"') pos += cell[pos] === "\\" ? 2 : 1;
      if (pos >= cell.length) fail("header", "unterminated JSON value");
      pos += 1;
      let parsed: unknown;
      try {
        parsed = JSON.parse(cell.slice(start, pos));
      } catch {
        return fail("header", "invalid JSON value");
      }
      return typeof parsed === "string" && wellFormed(parsed) ? parsed : fail("header", "a header value has a lone surrogate");
    }
    while (pos < cell.length && !stops.includes(cell[pos] ?? "")) pos += 1;
    return cell.slice(start, pos);
  };
  let prefix: string | undefined;
  let suffix: string | undefined;
  let fallback: string | number | boolean | undefined;
  if (cell[pos] === "~") {
    if (type !== "string") fail("header", "a template needs a string column");
    pos += 1;
    prefix = readValue("*");
    if (cell[pos] !== "*") fail("header", "a template needs *");
    pos += 1;
    suffix = readValue("=");
  }
  if (cell[pos] === "=") {
    pos += 1;
    const raw = cell.slice(pos);
    if (type === "string") fallback = readValue("");
    else if (type === "boolean") fallback = raw === "true" ? true : raw === "false" ? false : fail("header", "bad boolean default");
    else {
      fallback = Number(raw);
      if (!NUMBER_CELL.test(raw) || !Number.isFinite(fallback)) fail("header", "bad number default");
    }
    pos = cell.length;
  }
  if (pos !== cell.length) fail("header", `trailing text in ${JSON.stringify(cell)}`);
  const column: WriteColumn = {
    path, type,
    ...(nullable === "?" ? { nullable: true } : {}),
    ...(prefix ? { prefix } : {}),
    ...(suffix ? { suffix } : {}),
    ...(fallback === undefined ? {} : { default: fallback }),
  };
  if (columnSpec(column) !== cell) fail("header", `noncanonical column ${JSON.stringify(cell)}`);
  return column;
}

// One cell under the write profile cell rules. undefined means absent.
function readCell(cell: string, column: WriteColumn, options: LogOptions): JsonValue | undefined {
  if (cell === "") return column.default;
  if (cell === "null" && column.nullable === true) return null;
  if (column.type === "number") {
    const value = Number(cell);
    if (!NUMBER_CELL.test(cell) || !Number.isFinite(value)) return fail("cell", `bad number ${cell}`);
    if (value === 0 && (cell.startsWith("-") || !/^0(?:\.0+)?(?:[eE]|$)/.test(cell))) return fail("cell", `bad zero ${cell}`);
    return value;
  }
  if (column.type === "boolean") {
    if (cell === "true" || (options.shortBooleans && cell === "1")) return true;
    if (cell === "false" || (options.shortBooleans && cell === "0")) return false;
    return fail("cell", `bad boolean ${cell}`);
  }
  let text = cell;
  if (cell.startsWith('"')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(cell.replace(/ +$/, ""));
    } catch {
      return fail("cell", `bad JSON string ${cell}`);
    }
    text = typeof parsed === "string" ? parsed : fail("cell", `bad JSON string ${cell}`);
  }
  return `${column.prefix ?? ""}${text}${column.suffix ?? ""}`;
}

const define = (target: Record<string, unknown>, key: string, value: unknown): void => {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
};
const own = (target: Record<string, unknown>, key: string): unknown => (Object.hasOwn(target, key) ? target[key] : undefined);

function buildRecord(values: readonly (JsonValue | undefined)[], columns: readonly WriteColumn[]): JsonObject {
  const record: Record<string, unknown> = {};
  columns.forEach(({ path }, index) => {
    const value = values[index];
    if (value === undefined) return;
    const [root = "", child] = path.split(".");
    if (child === undefined) {
      define(record, root, value);
      return;
    }
    let parent = own(record, root);
    if (!isObject(parent)) {
      parent = {};
      define(record, root, parent);
    }
    define(parent as Record<string, unknown>, child, value);
  });
  return record as JsonObject;
}

// The canonical cell. Type and sign checks come before the default
// comparison, and a value equal to the default is exempt from the affixes.
function writeCell(value: unknown, column: WriteColumn, options: LogOptions): string {
  const bad = (why: string): never => fail("record", `column ${column.path}: ${why}`);
  if (value === undefined) return column.default === undefined ? "" : bad("a defaulted field cannot be omitted");
  if (value === null) return column.nullable === true ? "null" : bad("not nullable");
  if (column.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value) || Object.is(value, -0)) return bad("needs a finite number other than -0");
    return value === column.default ? "" : String(value);
  }
  if (column.type === "boolean") {
    if (typeof value !== "boolean") return bad("needs a boolean");
    if (value === column.default) return "";
    return options.shortBooleans ? (value ? "1" : "0") : String(value);
  }
  if (typeof value !== "string") return bad("needs text");
  if (value === column.default) return "";
  const prefix = column.prefix ?? "";
  const suffix = column.suffix ?? "";
  if (value.length < prefix.length + suffix.length || !value.startsWith(prefix) || !value.endsWith(suffix)) bad("affixes");
  const stored = value.slice(prefix.length, value.length - suffix.length);
  const bare = stored !== "" && !stored.startsWith('"') && !troublesome(stored) && !(column.nullable === true && stored === "null");
  return bare ? stored : JSON.stringify(stored);
}

function checkRecordShape(record: unknown, columns: readonly WriteColumn[]): Record<string, unknown> {
  if (!isObject(record)) return fail("record", "a record must be an object");
  const flat = new Set<string>();
  const parents = new Map<string, Set<string>>();
  for (const { path } of columns) {
    const [root = "", child] = path.split(".");
    if (child === undefined) flat.add(root);
    else parents.set(root, (parents.get(root) ?? new Set<string>()).add(child));
  }
  for (const key of Object.keys(record)) {
    if (flat.has(key)) continue;
    const children = parents.get(key) ?? fail("record", `field ${JSON.stringify(key)} has no column`);
    const value = record[key];
    if (!isObject(value) || Object.keys(value).length === 0) fail("record", `${key} must be a nonempty object`);
    for (const child of Object.keys(value as object)) if (!children.has(child)) fail("record", `field ${key}.${child} has no column`);
  }
  return record;
}

export function writeRow(input: unknown, columns: readonly WriteColumn[], options: LogOptions): string {
  const record = checkRecordShape(input, columns);
  const cells = columns.map((column) => {
    const [root = "", child] = column.path.split(".");
    const top = own(record, root);
    const value = child === undefined ? top : top === undefined ? undefined : own(top as Record<string, unknown>, child);
    return writeCell(value, column, options);
  });
  while (options.trimTrailingTabs && cells.at(-1) === "") cells.pop();
  if (RESERVED_ROW.test(cells.join("\t"))) cells[0] = JSON.stringify(cells[0]);
  return cells.join("\t");
}

export function readLog(text: string): Log {
  if (text === "") fail("empty", "empty text");
  if (text.includes("\r")) fail("line-ending", "CR in a log");
  if (!text.endsWith("\n")) fail("unterminated", "a log ends with LF");
  const [header = "", ...rows] = text.slice(0, -1).split("\n");
  const cells = header.split("\t");
  const marker = MARKER.exec(cells.pop() ?? "") ?? fail("header", "the last header cell must be the marker");
  if (cells.length === 0) fail("header", "a log needs a column");
  const columns = cells.map(parseColumn);
  checkSchema(columns, "schema");
  const options = { trimTrailingTabs: marker[1]?.startsWith("trim") === true, shortBooleans: marker[1]?.endsWith("bool01") === true };
  const records = rows.map((row, index) => {
    const parts = row.split("\t");
    if (options.trimTrailingTabs ? parts.length > columns.length : parts.length !== columns.length) fail("width", `row ${index} has ${parts.length} cells`);
    const record = buildRecord(columns.map((column, at) => readCell(parts[at] ?? "", column, options)), columns);
    if (writeRow(record, columns, options) !== row) fail("canonical", `row ${index} is not canonical`);
    return record;
  });
  return { header, columns, options, rows, records };
}

export function appendRecords(text: string, records: readonly unknown[]): string {
  const { columns, options } = readLog(text);
  return text + records.map((record) => `${writeRow(record, columns, options)}\n`).join("");
}

export function appendAnswer(text: string, answer: string): string {
  const { columns, options } = readLog(text);
  let records: JsonObject[];
  try {
    records = readRows(answer, columns, options);
  } catch (error) {
    return fail("answer", error instanceof Error ? error.message : "invalid answer");
  }
  return appendRecords(text, records);
}

export function sliceLog(text: string, slice: unknown): string {
  const { header, rows } = readLog(text);
  const bad = (): never => fail("argument", "invalid slice");
  const size = (value: unknown): number => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : bad());
  if (!isObject(slice)) bad();
  const item = slice as Record<string, unknown>;
  const keys = Object.keys(item).sort().join(",");
  let kept: string[];
  if (item.kind === "range" && keys === "end,kind,start") {
    const start = size(item.start);
    const end = size(item.end);
    if (start > end) bad();
    kept = rows.slice(Math.min(start, rows.length), Math.min(end, rows.length));
  } else if ((item.kind === "head" || item.kind === "tail") && keys === "count,kind") {
    const count = size(item.count);
    kept = item.kind === "head" ? rows.slice(0, count) : rows.slice(Math.max(0, rows.length - count));
  } else return bad();
  return [header, ...kept].map((line) => `${line}\n`).join("");
}

function createColumn(input: unknown): WriteColumn {
  const bad = (why: string): never => fail("schema", why);
  if (!isObject(input)) return bad("a column must be an object");
  for (const key of Object.keys(input)) if (!COLUMN_KEYS.includes(key)) bad(`unknown column field ${key}`);
  const { path, type, nullable, prefix, suffix } = input;
  if (typeof path !== "string" || !PATH.test(path)) bad("bad path");
  if (type !== "string" && type !== "number" && type !== "boolean") return bad("bad type");
  if (nullable !== undefined && typeof nullable !== "boolean") bad("bad nullable");
  for (const affix of [prefix, suffix]) {
    if (affix !== undefined && (type !== "string" || typeof affix !== "string" || !wellFormed(affix))) bad("bad affix");
  }
  const fallback = input.default;
  if (fallback !== undefined) {
    if (typeof fallback !== type) bad("default type");
    if (typeof fallback === "number" && (!Number.isFinite(fallback) || Object.is(fallback, -0))) bad("bad number default");
    if (typeof fallback === "string" && !wellFormed(fallback)) bad("a lone surrogate in a default");
  }
  return input as unknown as WriteColumn;
}

export function createLog(columns: unknown, options: unknown): string {
  if (!Array.isArray(columns) || columns.length === 0) fail("schema", "columns must be a nonempty array");
  const list = (columns as unknown[]).map(createColumn);
  checkSchema(list, "schema");
  if (!isObject(options) || Object.keys(options).sort().join(",") !== "shortBooleans,trimTrailingTabs") return fail("schema", "bad options");
  const { trimTrailingTabs, shortBooleans } = options;
  if (typeof trimTrailingTabs !== "boolean" || typeof shortBooleans !== "boolean") fail("schema", "options must be booleans");
  return `${headerLine(list, { trimTrailingTabs: trimTrailingTabs === true, shortBooleans: shortBooleans === true })}\n`;
}
