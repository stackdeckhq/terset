import { setPath } from "./entry-syntax.ts";
import { readRows } from "./write-profile.ts";
import type { WriteColumn } from "./write-profile.ts";
import type { JsonObject, JsonValue } from "./terset.ts";

export type LogErrorCode = "empty" | "line-ending" | "unterminated" | "header" | "schema" | "width" | "cell" | "canonical" | "record" | "answer" | "argument";

export class LogError extends SyntaxError {
  readonly code: LogErrorCode;

  constructor(code: LogErrorCode, message: string) {
    super(code + ": " + message);
    this.name = "LogError";
    this.code = code;
  }
}

export type LogColumn = WriteColumn;
export interface LogOptions {
  readonly trimTrailingTabs?: boolean;
  readonly shortBooleans?: boolean;
}
export type LogSlice =
  | { readonly kind: "head" | "tail"; readonly count: number }
  | { readonly kind: "range"; readonly start: number; readonly end: number };
export interface Log {
  readonly header: string;
  readonly columns: readonly LogColumn[];
  readonly options: Required<LogOptions>;
  readonly rows: readonly string[];
  readonly records: readonly JsonObject[];
}

interface Schema {
  columns: LogColumn[];
  paths: string[][];
  fields: Map<string, Set<string> | null>;
  options: Required<LogOptions>;
}

function fail(code: LogErrorCode, message: string): never {
  throw new LogError(code, message);
}

const PATH = "[A-Za-z_$][A-Za-z0-9_$-]*(?:\\.[A-Za-z_$][A-Za-z0-9_$-]*)?";
const PATH_ONLY = new RegExp("^" + PATH + "$");
const COLUMN_HEAD = new RegExp("^(" + PATH + "):(string|number|boolean)(\\?)?");
const MARKER = /^@log(?::(trim(?:,bool01)?|bool01))?$/;
const NUMBER = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
const ZERO = /^0(?:\.0+)?(?:[eE][+-]?[0-9]+)?$/;
const RESERVED = /^(?:END_ROWS|---|\x60{3}[A-Za-z0-9_-]*)$/;
const COLUMN_KEYS = ["path", "type", "nullable", "prefix", "suffix", "default"];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loneSurrogate(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return code >= 0xd800 && code <= 0xdfff;
}

function wellFormed(text: string): boolean {
  for (const char of text) if (loneSurrogate(char)) return false;
  return true;
}

function bareText(text: string): boolean {
  if (!text || text.startsWith('"')) return false;
  for (const char of text) {
    if (char.charCodeAt(0) < 0x20 || "\x7f\x85\u2028\u2029".includes(char) || loneSurrogate(char)) return false;
  }
  return true;
}

function headerValue(value: string): string {
  return bareText(value) && value.trim() === value && !/[*=]/.test(value) ? value : JSON.stringify(value);
}

function columnSpec(column: LogColumn): string {
  let text = column.path + ":" + column.type + (column.nullable ? "?" : "");
  const { prefix = "", suffix = "", default: fallback } = column;
  if (prefix || suffix) text += "~" + (prefix && headerValue(prefix)) + "*" + (suffix && headerValue(suffix));
  if (fallback !== undefined) text += "=" + (typeof fallback === "string" ? headerValue(fallback) : String(fallback));
  return text;
}

function headerLine({ columns, options }: Schema): string {
  const flags = [options.trimTrailingTabs ? "trim" : "", options.shortBooleans ? "bool01" : ""].filter(Boolean);
  return [...columns.map(columnSpec), flags.length ? "@log:" + flags.join(",") : "@log"].join("\t");
}

function prepare(columns: LogColumn[], options: Required<LogOptions>): Schema {
  const fields = new Map<string, Set<string> | null>();
  const paths = columns.map(({ path }) => {
    const segments = path.split(".");
    const [root = "", child] = segments;
    const previous = fields.get(root);
    if (child === undefined) {
      if (previous !== undefined) fail("schema", "Duplicate or conflicting column " + path);
      fields.set(root, null);
    } else {
      if (previous === null || previous?.has(child)) fail("schema", "Duplicate or conflicting column " + path);
      fields.set(root, (previous ?? new Set<string>()).add(child));
    }
    return segments;
  });
  return { columns, paths, fields, options };
}

function parseColumn(cell: string): LogColumn {
  const [head, path, type, nullable] = COLUMN_HEAD.exec(cell) ?? [];
  if (head === undefined || path === undefined || (type !== "string" && type !== "number" && type !== "boolean")) {
    return fail("header", "Invalid column " + JSON.stringify(cell));
  }
  let pos = head.length;
  function readValue(stop: string): string {
    const start = pos;
    if (cell[pos] === '"') {
      pos++;
      while (pos < cell.length && cell[pos] !== '"') pos += cell[pos] === "\\" ? 2 : 1;
      if (pos >= cell.length) fail("header", "Unterminated JSON header value");
      pos++;
      const value = readQuoted(cell.slice(start, pos), "header");
      if (!wellFormed(value)) fail("header", "A header value has a lone surrogate");
      return value;
    }
    while (pos < cell.length && cell[pos] !== stop) pos++;
    return cell.slice(start, pos);
  }
  let prefix = "";
  let suffix = "";
  let fallback: LogColumn["default"];
  if (cell[pos] === "~") {
    if (type !== "string") fail("header", "Only string columns can have affixes");
    pos++;
    prefix = readValue("*");
    if (cell[pos] !== "*") fail("header", "A template needs *");
    pos++;
    suffix = readValue("=");
  }
  if (cell[pos] === "=") {
    pos++;
    if (type === "string") fallback = readValue("");
    else {
      const raw = cell.slice(pos);
      fallback = type === "number" ? readNumber(raw, "header") : readBoolean(raw, false, "header");
      pos = cell.length;
    }
  }
  const column: LogColumn = {
    path, type,
    ...(nullable ? { nullable: true } : {}),
    ...(prefix ? { prefix } : {}),
    ...(suffix ? { suffix } : {}),
    ...(fallback !== undefined ? { default: fallback } : {}),
  };
  if (pos !== cell.length || columnSpec(column) !== cell) fail("header", "Noncanonical column " + JSON.stringify(cell));
  return column;
}

function parseHeader(header: string): Schema {
  const cells = header.split("\t");
  const marker = MARKER.exec(cells.pop() ?? "");
  if (!marker || !cells.length) fail("header", "A log needs columns and a final @log marker");
  const flags = marker[1] ?? "";
  return prepare(cells.map(parseColumn), {
    trimTrailingTabs: flags.startsWith("trim"),
    shortBooleans: flags.endsWith("bool01"),
  });
}

function readQuoted(cell: string, code: "header" | "cell"): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cell);
  } catch {
    return fail(code, "Invalid JSON string " + JSON.stringify(cell));
  }
  return typeof parsed === "string" ? parsed : fail(code, "Expected a JSON string");
}

function readNumber(cell: string, code: "header" | "cell"): number {
  const value = Number(cell);
  if (NUMBER.test(cell) && Number.isFinite(value) && (value !== 0 || ZERO.test(cell))) return value;
  return fail(code, "Expected a finite number other than negative zero");
}

function readBoolean(cell: string, short: boolean, code: "header" | "cell"): boolean {
  if (cell === "true" || (short && cell === "1")) return true;
  if (cell === "false" || (short && cell === "0")) return false;
  return fail(code, "Invalid boolean");
}

function readCell(cell: string, column: LogColumn, short: boolean): JsonValue | undefined {
  if (!cell) return column.default;
  if (column.nullable && cell === "null") return null;
  if (column.type === "number") return readNumber(cell, "cell");
  if (column.type === "boolean") return readBoolean(cell, short, "cell");
  const value = cell.startsWith('"') ? readQuoted(cell, "cell") : cell;
  return (column.prefix ?? "") + value + (column.suffix ?? "");
}

function writeCell(value: unknown, column: LogColumn, short: boolean): string {
  function bad(message: string): never {
    return fail("record", "Column " + column.path + ": " + message);
  }
  if (value === undefined) return column.default === undefined ? "" : bad("A defaulted field cannot be omitted");
  if (value === null) return column.nullable ? "null" : bad("Expected a non-null value");
  if (column.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value) || Object.is(value, -0)) return bad("Expected a finite number other than negative zero");
    return value === column.default ? "" : String(value);
  }
  if (column.type === "boolean") {
    if (typeof value !== "boolean") return bad("Expected a boolean");
    if (value === column.default) return "";
    return short ? (value ? "1" : "0") : String(value);
  }
  if (typeof value !== "string") return bad("Expected text");
  if (value === column.default) return "";
  const { prefix = "", suffix = "" } = column;
  if (value.length < prefix.length + suffix.length || !value.startsWith(prefix) || !value.endsWith(suffix)) {
    return bad("Expected the column's prefix and suffix");
  }
  const text = value.slice(prefix.length, value.length - suffix.length);
  return bareText(text) && !(column.nullable && text === "null") ? text : JSON.stringify(text);
}

function writeRow(input: unknown, schema: Schema): string {
  if (!isObject(input)) return fail("record", "Expected a record object");
  for (const [key, value] of Object.entries(input)) {
    const children = schema.fields.get(key);
    if (children === undefined || value === undefined) fail("record", "Invalid field " + key);
    if (children === null) continue;
    if (!isObject(value)) return fail("record", "Expected a nested object for " + key);
    const entries = Object.entries(value);
    if (!entries.length || entries.some(([child, field]) => !children.has(child) || field === undefined)) {
      fail("record", "Empty nested object or invalid field under " + key);
    }
  }
  const cells = schema.columns.map((column, index) => {
    const [root = "", child] = schema.paths[index] ?? [];
    const top = Object.hasOwn(input, root) ? input[root] : undefined;
    const value = child === undefined ? top : isObject(top) && Object.hasOwn(top, child) ? top[child] : undefined;
    return writeCell(value, column, schema.options.shortBooleans);
  });
  while (schema.options.trimTrailingTabs && cells.at(-1) === "") cells.pop();
  const row = cells.join("\t");
  return RESERVED.test(row) ? JSON.stringify(row) : row;
}

function checkColumn(input: unknown): LogColumn {
  if (!isObject(input) || Object.keys(input).some((key) => !COLUMN_KEYS.includes(key))) {
    return fail("schema", "Invalid column fields");
  }
  const { path, type, nullable, prefix, suffix, default: fallback } = input;
  if (typeof path !== "string" || !PATH_ONLY.test(path) || (type !== "string" && type !== "number" && type !== "boolean")) {
    return fail("schema", "Invalid column path or type");
  }
  if (nullable !== undefined && typeof nullable !== "boolean") return fail("schema", "Invalid nullable option");
  for (const affix of [prefix, suffix]) {
    if (affix !== undefined && (type !== "string" || typeof affix !== "string" || !wellFormed(affix))) fail("schema", "Invalid column affix");
  }
  if (fallback !== undefined && typeof fallback !== type) fail("schema", "Invalid default type");
  if (typeof fallback === "number" && (!Number.isFinite(fallback) || Object.is(fallback, -0))) fail("schema", "Invalid number default");
  if (typeof fallback === "string" && !wellFormed(fallback)) fail("schema", "A default has a lone surrogate");
  return {
    path, type,
    ...(nullable === true ? { nullable } : {}),
    ...(typeof prefix === "string" && prefix ? { prefix } : {}),
    ...(typeof suffix === "string" && suffix ? { suffix } : {}),
    ...(typeof fallback === "string" || typeof fallback === "number" || typeof fallback === "boolean" ? { default: fallback } : {}),
  };
}

function schemaFor(columns: unknown, options: unknown): Schema {
  if (!Array.isArray(columns) || !columns.length) fail("schema", "Expected a nonempty array of columns");
  if (!isObject(options) || Object.entries(options).some(([key, value]) =>
    (key !== "trimTrailingTabs" && key !== "shortBooleans") || typeof value !== "boolean")) {
    return fail("schema", "Invalid log options");
  }
  return prepare(Array.from(columns as unknown[], checkColumn), {
    trimTrailingTabs: options.trimTrailingTabs === true,
    shortBooleans: options.shortBooleans === true,
  });
}

/** Create a Log version 1 header followed by LF. */
export function createLog(columns: readonly LogColumn[], options: LogOptions = {}): string {
  return headerLine(schemaFor(columns, options)) + "\n";
}

/** Read the complete log and enforce its canonical byte spelling. */
export function readLog(text: string): Log {
  if (!text) fail("empty", "Empty log");
  if (text.includes("\r")) fail("line-ending", "CR in a log");
  if (!text.endsWith("\n")) fail("unterminated", "A log ends with LF");
  const [header = "", ...rows] = text.slice(0, -1).split("\n");
  const schema = parseHeader(header);
  const { options, columns, paths } = schema;
  const records = rows.map((row, index) => {
    const parts = row.split("\t");
    if (options.trimTrailingTabs ? parts.length > columns.length : parts.length !== columns.length) {
      fail("width", `Wrong cell count on row ${index + 1}`);
    }
    const record: JsonObject = {};
    columns.forEach((column, at) => {
      const value = readCell(parts[at] ?? "", column, options.shortBooleans);
      if (value !== undefined) setPath(record, paths[at] ?? [], value);
    });
    if (writeRow(record, schema) !== row) fail("canonical", `Noncanonical row ${index + 1}`);
    return record;
  });
  return { header, columns, options, rows, records };
}

/** Append records or a write-profile answer as canonical rows. */
export function appendLog(text: string, input: readonly unknown[] | string): string {
  const { columns, options } = readLog(text);
  let records: readonly unknown[];
  if (typeof input === "string") {
    try {
      records = readRows(input, columns, options);
    } catch (error) {
      return fail("answer", error instanceof Error ? error.message : "Invalid answer");
    }
  } else if (Array.isArray(input)) records = input;
  else return fail("record", "Expected an array of records");
  const schema = prepare([...columns], options);
  return text + Array.from(records, (record) => writeRow(record, schema) + "\n").join("");
}

/** Select complete rows after validating the entire log. */
export function sliceLog(text: string, slice: LogSlice): string {
  const { header, rows } = readLog(text);
  const bad = (): never => fail("argument", "Invalid slice");
  const size = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : bad();
  if (!isObject(slice)) return bad();
  const keys = Object.keys(slice).sort().join(",");
  let kept: readonly string[];
  if (slice.kind === "range" && keys === "end,kind,start") {
    const start = size(slice.start);
    const end = size(slice.end);
    if (start > end) bad();
    kept = rows.slice(start, end);
  } else if ((slice.kind === "head" || slice.kind === "tail") && keys === "count,kind") {
    const count = size(slice.count);
    kept = slice.kind === "head" ? rows.slice(0, count) : rows.slice(Math.max(0, rows.length - count));
  } else return bad();
  return [header, ...kept, ""].join("\n");
}

/** Fit guidance to the first line alone. */
export function logRulesFor(text: string): string {
  const { columns, options } = parseHeader(text.split("\n", 1)[0] ?? "");
  const sentences = ["The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type."];
  const defaults = columns.filter((column) => column.default !== undefined).length;
  if (!defaults) sentences.push("Empty cells mean absent.");
  else if (defaults < columns.length) sentences.push("An empty cell means absent, unless its column has a default.");
  if (columns.some((column) => column.type === "string")) sentences.push("A text cell that starts with a double quote is a JSON string.");
  if (columns.some((column) => column.path.includes("."))) sentences.push("Header a.b is field b in object a.");
  if (columns.some((column) => column.nullable)) sentences.push("path:type? accepts null.");
  if (columns.some((column) => column.prefix || column.suffix)) sentences.push("path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.");
  if (defaults) sentences.push("path:type=v means a blank cell is v.");
  if (options.trimTrailingTabs) sentences.push("With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.");
  if (options.shortBooleans) sentences.push("With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.");
  return sentences.join(" ");
}

/** Format one canonical row without its terminating LF. */
export function formatLogRow(columns: readonly LogColumn[], record: unknown, options: LogOptions = {}): string {
  return writeRow(record, schemaFor(columns, options));
}

/** Yield the header before pulling a record, then one LF-terminated row at a time. */
export function* encodeRowsStream(columns: readonly LogColumn[], rows: Iterable<unknown>, options: LogOptions = {}): IterableIterator<string> {
  const schema = schemaFor(columns, options);
  yield headerLine(schema) + "\n";
  for (const row of rows) yield writeRow(row, schema) + "\n";
}

/** Stream a log from an async cursor or a synchronous iterable. */
export async function* encodeRowsAsyncStream(columns: readonly LogColumn[], rows: AsyncIterable<unknown> | Iterable<unknown>, options: LogOptions = {}): AsyncIterableIterator<string> {
  const schema = schemaFor(columns, options);
  yield headerLine(schema) + "\n";
  for await (const row of rows) yield writeRow(row, schema) + "\n";
}
