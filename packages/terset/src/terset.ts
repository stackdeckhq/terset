import { KEY, MAX_ENTRY_SEGMENTS, MAX_HEADER_SEGMENTS, NAMED_MARKER, keyText, matchEntry, object, quotedEnd, readKey, set, setEntryPath, setPath, simpleSegment } from "./entry-syntax.ts";
import { safeId, table } from "./table-encode.ts";
import { childTableCandidate } from "./child-table-encode.ts";
import { hasChildHeading, readChildTable } from "./child-table-decode.ts";

export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };
export type JsonRoot = JsonObject | JsonValue[];

const MAX_JSON_DEPTH = 500;
const MIN_PATH_SAVINGS_BYTES = 256;
const MIN_CHILD_SAVINGS_BYTES = 256;
const DEPTH_ERROR = "Maximum JSON depth is 500.";

/** Format version to write. The decoder accepts all six versions. */
export type FormatVersion = "1.0" | "1.1" | "1.2" | "1.3" | "1.4" | "1.5";
export type LegacyFormat = Exclude<FormatVersion, "1.5">;
export interface EncodeOptions {
  /** "1.5" (default) adds child tables. "1.4" adds break rows and column labels. "1.3" adds sparse columns. "1.2" adds paths. "1.1" uses named cells. "1.0" uses empty cells. */
  format?: FormatVersion;
}

type RuleFeature = "table" | "empty" | "named" | "breakRow" | "quoted" | "json" | "id" | "keyed" | "nested" | "path" | "labeledCell" | "child" | "childTag";
const legacyRules: readonly [feature: RuleFeature, sentence: string][] = [
  ["table", "Tables use tab-separated headers and rows."],
  ["empty", "Empty cells mean absent."],
  ["named", "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent."],
  ["breakRow", "A row with fewer cells than the header lists all its fields as name=value."],
  ["quoted", "JSON quotes distinguish numeric, boolean or null text from scalars."],
  ["json", "Nested cells use JSON."],
  ["id", "A leading bare id header marks string IDs."],
  ["keyed", "name{N} has N entries; the @key column holds each entry's key and is not a field."],
  ["nested", "Header a.b is field b in object a."],
  ["path", "Key a/b is field b in object a."],
  ["labeledCell", "A cell written as name=value under its own column belongs to that column."],
];
const fittedRules: typeof legacyRules = [
  ...legacyRules,
  ["child", "For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent’s list cell."],
  ["childTag", "With several child columns, a tab and space mark the child field before its rows."],
];

/** The full rules for the default format. Use rulesFor for child tables. */
export const RULES = legacyRules.map(([, sentence]) => sentence).join(" ");

/** The rules needed by this canonical text. Rejects the same text as decode. */
export function rulesFor(text: string): string {
  const features = new Set<RuleFeature>();
  parseDocument(text, features);
  return fittedRules.flatMap(([feature, sentence]) =>
    features.has(feature) ? [sentence] : []).join(" ");
}

// Each digit run has one way to match, so a failed match costs linear time.
const NUMBER_LIKE = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/;
function bare(text: string): boolean {
  return safeId(text)
    && !/^["{[]/.test(text) && !NUMBER_LIKE.test(text)
    && !["true", "false", "null", "undefined", "NaN", "Infinity", "-Infinity"].includes(text);
}

function cell(value: JsonValue): string {
  if (typeof value === "string" && bare(value)) return value;
  // JSON normalizes -0. Reject it up front instead of silently losing its sign.
  return JSON.stringify(value);
}

function validate(value: unknown, depth = 0, ancestors = new Set<object>()): asserts value is JsonValue {
  if (depth > MAX_JSON_DEPTH) throw new TypeError(DEPTH_ERROR);
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Object.is(value, -0)) throw new TypeError("Numbers must be finite and must not be negative zero.");
    return;
  }
  if (typeof value !== "object") throw new TypeError("Expected JSON data.");
  if (ancestors.has(value)) throw new TypeError("Cyclic JSON data.");
  const array = Array.isArray(value);
  const prototype = array ? null : Object.getPrototypeOf(value) as object | null;
  // JSON.stringify would call toJSON and write its result instead of the data. A data key named toJSON holds JSON, never a function.
  if (typeof (value as { toJSON?: unknown }).toJSON === "function" || (prototype !== null && Object.getPrototypeOf(prototype) !== null)) throw new TypeError("Expected a plain JSON object.");
  if (Object.getOwnPropertySymbols(value).length) throw new TypeError("JSON has no symbol keys.");
  ancestors.add(value);
  if (array) {
    for (let i = 0; i < value.length; i++) {
      if (!Object.hasOwn(value, i)) throw new TypeError("Sparse arrays are not JSON.");
      validate(value[i], depth + 1, ancestors);
    }
  } else {
    for (const entry of Object.values(value)) validate(entry, depth + 1, ancestors);
  }
  ancestors.delete(value);
}

const utf8 = new TextEncoder();

function listTable(value: JsonValue, format: LegacyFormat, bytes?: number, writeCell = cell) {
  if (!Array.isArray(value) || !value.every(object)) return null;
  bytes ??= utf8.encode(JSON.stringify(value)).length;
  const body = table(value, format, [], bytes, writeCell);
  return body !== null && body.bytes < bytes ? body : null;
}

// Keep measured fragments so a parent can count a child's JSON or path
// lines without serializing or copying either candidate again.
interface Text { bytes: number; parts: string | Text[] }
interface EntryPlan { json: Text; base: Text; entry: Text }

function measured(parts: string): Text {
  return { bytes: utf8.encode(parts).length, parts };
}

function join(parts: Text[], separator?: Text): Text {
  const bytes = parts.reduce((sum, part) => sum + part.bytes, 0);
  return separator && parts.length > 1
    ? { bytes: bytes + (parts.length - 1) * separator.bytes,
      parts: parts.flatMap((part, index) => index === 0 ? [part] : [separator, part]) }
    : { bytes, parts };
}

function render(text: Text): string {
  if (typeof text.parts === "string") return text.parts;
  const strings: string[] = [];
  function append(part: Text): void {
    if (typeof part.parts === "string") strings.push(part.parts);
    else for (const child of part.parts) append(child);
  }
  append(text);
  return strings.join("");
}

const slash = measured("/");
const lf = measured("\n");
const comma = measured(",");
const openObject = measured("{");
const closeObject = measured("}");
const valuePrefix = measured(": ");

function entryForm(name: Text, value: JsonValue, json: Text, format: LegacyFormat, writeCell: typeof cell): Text {
  if (Array.isArray(value)) {
    const body = listTable(value, format, json.bytes, writeCell);
    if (body !== null) return join([name, measured(`[${value.length}]:\n`), body]);
  }
  const fallback = join([name, valuePrefix, typeof value === "string" && bare(value) ? measured(value) : json]);
  if (!object(value)) return fallback;
  const keys = Object.keys(value);
  const rows = Object.values(value);
  if (keys.length < 2 || !keys.every(key => safeId(key) && !matchEntry(key)) || !rows.every(object)) return fallback;
  const body = table(rows, format, keys, fallback.bytes, writeCell);
  if (body === null) return fallback;
  const keyed = join([name, measured(`{${keys.length}}:\n`), body]);
  return keyed.bytes < fallback.bytes ? keyed : fallback;
}

function planEntry(name: Text, value: JsonValue, remaining: number, format: LegacyFormat, compact: WeakMap<object, Text>, writeCell: typeof cell): EntryPlan {
  const members = remaining > 0 && object(value) ? Object.entries(value) : [];
  let json: Text;
  let path: Text | undefined;
  if (members.length) {
    const fields: Text[] = [];
    const entries: Text[] = [];
    for (const [key, child] of members) {
      const quoted = JSON.stringify(key);
      const childName = join([name, slash, measured(KEY.test(key) ? key : quoted)]);
      const plan = planEntry(childName, child, remaining - 1, format, compact, writeCell);
      fields.push(join([measured(quoted + ":"), plan.json]));
      entries.push(plan.entry);
    }
    json = join([openObject, join(fields, comma), closeObject]);
    path = join(entries, lf);
  } else {
    json = value !== null && typeof value === "object"
      ? compact.get(value) ?? measured(JSON.stringify(value)) : measured(JSON.stringify(value));
  }
  if (value !== null && typeof value === "object") compact.set(value, json);
  const base = entryForm(name, value, json, format, writeCell);
  return { json, base, entry: path && path.bytes < base.bytes ? path : base };
}

/** Encode a JSON object or array as Terset text. */
export function encode(value: JsonRoot, options: EncodeOptions = {}): string {
  const given: unknown = options;
  if (typeof given !== "object" || given === null || Array.isArray(given)) throw new TypeError("Expected an options object.");
  const { format = "1.5" } = given as { format?: unknown };
  if (format !== "1.0" && format !== "1.1" && format !== "1.2" && format !== "1.3" && format !== "1.4" && format !== "1.5") {
    throw new TypeError('format must be "1.0", "1.1", "1.2", "1.3", "1.4" or "1.5".');
  }
  validate(value);
  if (!Array.isArray(value) && !object(value)) throw new TypeError("Terset requires a root object or array.");
  const baseline = encodeLegacy(value, format === "1.5" ? "1.4" : format);
  if (format !== "1.5") return baseline;
  const candidate = childTableCandidate(value, baseline, cell);
  return candidate !== baseline && utf8.encode(baseline).length - utf8.encode(candidate).length >= MIN_CHILD_SAVINGS_BYTES
    ? candidate : baseline;
}

function encodeLegacy(value: JsonRoot, format: LegacyFormat): string {
  if (Array.isArray(value)) {
    const body = listTable(value, format);
    return body === null ? JSON.stringify(value) : `[${value.length}]\n${body.parts}`;
  }
  if (!Object.keys(value).length) return "{}";
  if (format === "1.0" || format === "1.1") return Object.entries(value).map(([key, entry]) =>
    render(entryForm(measured(keyText(key)), entry, measured(JSON.stringify(entry)), format, cell))).join("\n");
  const compact = new WeakMap<object, Text>();
  const writeCell = (value: JsonValue): string => {
    if (value === null || typeof value !== "object") return cell(value);
    let json = compact.get(value);
    if (!json) {
      json = measured(JSON.stringify(value));
      compact.set(value, json);
    }
    const text = render(json);
    json.parts = text;
    return text;
  };
  const plans = Object.entries(value).map(([key, entry]) =>
    planEntry(measured(keyText(key)), entry, MAX_ENTRY_SEGMENTS - 1, format, compact, writeCell));
  // Both candidates use the same line breaks between root entries.
  const savings = plans.reduce((bytes, plan) => bytes + plan.base.bytes - plan.entry.bytes, 0);
  const usePaths = savings >= MIN_PATH_SAVINGS_BYTES;
  return plans.map(plan => render(usePaths ? plan.entry : plan.base)).join("\n");
}

function readCell(text: string): JsonValue {
  if (!text) throw new SyntaxError("Empty values are allowed only as absent table cells.");
  if (/^["{[]/.test(text) || /^(?:true|false|null)$/.test(text) || NUMBER_LIKE.test(text)) {
    const value: unknown = JSON.parse(text);
    validate(value);
    return value;
  }
  if (!bare(text)) throw new SyntaxError("Invalid bare text.");
  return text;
}

function noteCell(raw: string, features: Set<RuleFeature> | undefined): void {
  if (raw === "") features?.add("empty");
  else if (raw.startsWith('"')) features?.add("quoted");
  else if (raw.startsWith("{") || raw.startsWith("[")) features?.add("json");
}

/** Splits a name=value cell. The name is one field: bare, or a JSON string. */
function readNamedCell(text: string): [key: string, raw: string] {
  let end: number;
  if (text.startsWith('"')) {
    end = quotedEnd(text);
    if (end < 0) throw new SyntaxError("Invalid field name.");
  } else {
    end = text.indexOf("=");
    if (end < 0) throw new SyntaxError("Expected name=value cell.");
    if (!simpleSegment(text.slice(0, end))) throw new SyntaxError("Invalid field name.");
  }
  if (text[end] !== "=") throw new SyntaxError("Expected name=value cell.");
  return [readKey(text.slice(0, end)), text.slice(end + 1)];
}

function readNamedFields(cells: string[], start: number, row: JsonObject, features: Set<RuleFeature> | undefined): void {
  for (let column = start; column < cells.length; column++) {
    const [key, raw] = readNamedCell(cells[column]!);
    noteCell(raw, features);
    set(row, key, readCell(raw));
  }
}

type HeaderTrie = Map<string, HeaderTrie | true>;

function readTable(lines: string[], start: number, count: number, keyed: boolean, rowDepth: number, features?: Set<RuleFeature>): JsonRoot {
  const rawHeader = lines[start];
  if (rawHeader === undefined) throw new SyntaxError("Missing table header.");
  const fields = rawHeader.split("\t");
  if (keyed && fields.shift() !== "@key") throw new SyntaxError("Missing @key marker.");
  const named = fields.at(-1) === NAMED_MARKER;
  if (named) fields.pop();
  if (!fields.length && !named) throw new SyntaxError("Missing table fields.");
  const paths = fields.map(field => {
    const path = field.startsWith('"') ? [readKey(field)] : field.split(".", MAX_HEADER_SEGMENTS + 1);
    if (path.length > MAX_HEADER_SEGMENTS) throw new SyntaxError("Maximum header path is 8 segments.");
    if (rowDepth + path.length > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
    return path;
  });
  features?.add("table");
  if (named) features?.add("named");
  if (keyed) features?.add("keyed");
  if (paths.some(path => path.length > 1)) features?.add("nested");
  const trie: HeaderTrie = new Map();
  for (let index = 0; index < paths.length; index++) {
    const path = paths[index]!;
    if (!fields[index]!.startsWith('"') && !path.every(simpleSegment)) throw new SyntaxError("Invalid header.");
    let node = trie;
    for (const [position, segment] of path.entries()) {
      const child = node.get(segment);
      if (position === path.length - 1) {
        if (child !== undefined) throw new SyntaxError("Duplicate or conflicting header.");
        node.set(segment, true);
      } else {
        if (child === true) throw new SyntaxError("Duplicate or conflicting header.");
        const next = child ?? new Map<string, HeaderTrie | true>();
        if (child === undefined) node.set(segment, next);
        node = next;
      }
    }
  }
  const ids = !keyed && fields[0] === "id";
  if (ids) features?.add("id");
  if (start + 1 + count > lines.length) throw new SyntaxError("Row count mismatch.");
  const breaks = new Map<number, JsonObject>();
  if (named && !keyed && fields.length > 1) {
    for (let index = 0; index < count; index++) {
      const cells = lines[start + 1 + index]!.split("\t", fields.length);
      if (cells.length === fields.length) continue;
      const row: JsonObject = {};
      readNamedFields(cells, 0, row, features);
      breaks.set(index, row);
    }
  }
  const prefixes = breaks.size ? fields.map(field => field + "=") : [];
  // A break row leaves header columns out, so it also states that missing cells mean absent.
  if (breaks.size) {
    features?.add("empty");
    features?.add("breakRow");
  }
  const result: JsonRoot = keyed ? {} : [];
  const expected = fields.length + (keyed ? 1 : 0);
  for (let index = 0; index < count; index++) {
    const breakRow = breaks.get(index);
    if (breakRow && Array.isArray(result)) {
      result.push(breakRow);
      continue;
    }
    const line = lines[start + 1 + index]!;
    // A named list row with no positional columns and no fields is empty.
    const cells = named && fields.length === 0 && !keyed && line === "" ? [] : line.split("\t");
    if (named ? cells.length < expected : cells.length !== expected) throw new SyntaxError("Wrong cell count.");
    const entryKey = keyed ? cells.shift() : undefined;
    const row: JsonObject = {};
    for (let column = 0; column < paths.length; column++) {
      let raw = cells[column]!;
      if (raw === "") {
        if (column === 0 && ids) throw new SyntaxError("Missing string id.");
        noteCell(raw, features);
        continue;
      }
      const prefix = prefixes[column];
      // Re-encoding checks which columns require labels once values are known.
      if (prefix !== undefined && raw.startsWith(prefix)) {
        if (column === 0) throw new SyntaxError("Unexpected label in first column.");
        raw = raw.slice(prefix.length);
        features?.add("labeledCell");
      }
      if (!(column === 0 && ids)) noteCell(raw, features);
      setPath(row, paths[column]!, column === 0 && ids ? raw : readCell(raw));
    }
    readNamedFields(cells, paths.length, row, features);
    if (Array.isArray(result)) result.push(row);
    else {
      if (entryKey === undefined || !safeId(entryKey) || matchEntry(entryKey)) throw new SyntaxError("Invalid entry key.");
      set(result, entryKey, row);
    }
  }
  return result;
}

function readCount(text: string): number {
  const count = Number(text);
  if (!Number.isSafeInteger(count) || count < 2) throw new SyntaxError("Invalid table count.");
  return count;
}

function readDocument(text: string, features?: Set<RuleFeature>): JsonRoot {
  const lines = text.split("\n");
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/.exec(lines[0]!) : null;
  let result: JsonRoot;
  const extensions = { paths: false, children: false };
  function readBlock(start: number, count: number, keyed: boolean, rowDepth: number): { value: JsonRoot; next: number } {
    if (!hasChildHeading(lines[start])) {
      return { value: readTable(lines, start, count, keyed, rowDepth, features), next: start + count + 1 };
    }
    const block = readChildTable(lines, start, count, keyed, rowDepth,
      (rows, start, count, keyed, rowDepth) => readTable(rows, start, count, keyed, rowDepth, features));
    extensions.children = true;
    features?.add("child");
    if (block.tagged) features?.add("childTag");
    return block;
  }
  if (rootCount) {
    const count = readCount(rootCount[1]!);
    const block = readBlock(1, count, false, 1);
    result = block.value;
    if (lines.length !== block.next) throw new SyntaxError("Row count mismatch.");
  } else if (text === "{}") result = {};
  else if (text.startsWith("[")) {
    const parsed: unknown = JSON.parse(text);
    validate(parsed);
    if (!Array.isArray(parsed)) throw new SyntaxError("Expected a JSON array.");
    result = parsed;
  } else {
    result = {};
    const parents = new WeakSet<JsonObject>();
    let index = 0;
    while (index < lines.length) {
      const match = matchEntry(lines[index++]!, true);
      if (!match) throw new SyntaxError("Expected root field.");
      const path = match.keys.map(readKey);
      if (path.length > 1) {
        extensions.paths = true;
        features?.add("path");
      }
      const rest = match.rest;
      let value: JsonValue;
      if (match.listCount !== undefined || match.keyedCount !== undefined) {
        if (rest !== "") throw new SyntaxError("Expected table header.");
        const count = readCount((match.listCount ?? match.keyedCount)!);
        const block = readBlock(index, count, match.keyedCount !== undefined, path.length + 1);
        value = block.value;
        index = block.next;
      } else {
        if (!rest.startsWith(" ")) throw new SyntaxError("Expected scalar field.");
        if (rest.slice(1).startsWith('"')) features?.add("quoted");
        value = readCell(rest.slice(1));
      }
      setEntryPath(result, path, value, parents);
    }
  }
  // Whole-document comparison also detects interleaved paths and versions.
  const noncanonical = extensions.children ? encode(result, { format: "1.5" }) !== text
    : encode(result, { format: "1.4" }) !== text && encode(result, { format: "1.3" }) !== text
    && (extensions.paths ? encode(result, { format: "1.2" }) !== text
    : encode(result, { format: "1.1" }) !== text && encode(result, { format: "1.0" }) !== text);
  if (noncanonical) throw new SyntaxError("Noncanonical Terset text.");
  return result;
}

/** Strict canonical decoder. Rejected text always raises SyntaxError. */
export function decode(text: string): JsonRoot {
  return parseDocument(text);
}

function parseDocument(text: string, features?: Set<RuleFeature>): JsonRoot {
  if (typeof text !== "string") throw new TypeError("Expected Terset text.");
  try {
    return readDocument(text, features);
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) {
      throw new SyntaxError(error.message, { cause: error });
    }
    throw error;
  }
}
