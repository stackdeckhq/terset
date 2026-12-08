import { quotedEnd, readKey, set, simpleSegment, utf8Bytes } from "./entry-syntax.ts";
import { safeId } from "./table-encode.ts";
import type { JsonObject, JsonValue } from "./terset.ts";
import { readInline } from "./format17-inline.ts";

export interface Text { bytes: number; parts: string | Text[] }
export function measured(parts: string): Text {
  return { bytes: utf8Bytes(parts), parts };
}
export function join(parts: Text[], separator?: Text): Text {
  const bytes = parts.reduce((sum, part) => sum + part.bytes, 0);
  return separator && parts.length > 1
    ? { bytes: bytes + (parts.length - 1) * separator.bytes,
      parts: parts.flatMap((part, index) => index === 0 ? [part] : [separator, part]) }
    : { bytes, parts };
}
export function render(text: Text): string {
  if (typeof text.parts === "string") return text.parts;
  const strings: string[] = [];
  function append(part: Text): void {
    if (typeof part.parts === "string") strings.push(part.parts);
    else for (const child of part.parts) append(child);
  }
  append(text);
  return strings.join("");
}

export const MAX_JSON_DEPTH = 500;
export const DEPTH_ERROR = "Maximum JSON depth is 500.";

export type RuleFeature =
  | "table" | "empty" | "named" | "breakRow" | "quoted" | "json"
  | "id" | "keyed" | "nested" | "path" | "labeledCell" | "child" | "childTag"
  | "constCol" | "seqCol" | "templateCol" | "defaultCol" | "nullableNested"
  | "templateOne" | "templateMid" | "inline" | "iso" | "dict";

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

export const fittedRules: typeof legacyRules = [
  ...legacyRules,
  ["child", "For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent’s list cell."],
  ["childTag", "With several child columns, a tab and space mark the child field before its rows."],
  ["constCol", "col==v is constant for all rows (omitted)."],
  ["seqCol", "col+=s[,d] generates a sequence by d (default +1, omitted)."],
  ["templateCol", "col~p*s (or col~p*m*s with left|right) wraps cells as text."],
  ["defaultCol", "col=v sets blank default v."],
  ["nullableNested", "a?.b=null sets a to null."],
];

/** The full rules for the legacy baseline. Use rulesFor for child tables, 1.6 modifiers and 1.7 syntax. */
export const RULES = legacyRules.map(([, sentence]) => sentence).join(" ");

const NUMBER_LIKE = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/;
const RESERVED_WORDS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity", "-Infinity"]);

export function bare(text: string): boolean {
  if (!safeId(text)) return false;
  const first = text.charCodeAt(0);
  if (first === 34 || first === 123 || first === 91) return false;
  if ((first >= 48 && first <= 57) || first === 45 || first === 43 || first === 46) {
    if (NUMBER_LIKE.test(text)) return false;
  }
  return !RESERVED_WORDS.has(text);
}

export function cell(value: JsonValue): string {
  if (typeof value === "string") return bare(value) ? value : JSON.stringify(value);
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === null) return "null";
  return JSON.stringify(value);
}

export function validate(value: unknown, depth = 0, ancestors = new Set<object>()): asserts value is JsonValue {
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

export function readCell(text: string, depth = 0, features?: Set<RuleFeature>): JsonValue {
  if (!text) throw new SyntaxError("Empty values are allowed only as absent table cells.");
  const first = text.charCodeAt(0);
  if (first >= 48 && first <= 57 && text.length <= 15) {
    if (text === "0") {
      if (depth > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
      return 0;
    }
    if (first !== 48) {
      let digits = true;
      for (let i = 1; i < text.length; i++) {
        const c = text.charCodeAt(i);
        if (c < 48 || c > 57) { digits = false; break; }
      }
      if (digits) {
        if (depth > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
        return Number(text);
      }
    }
  }
  if (first === 123 || first === 91) {
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      value = readInline(text, depth, features);
    }
    validate(value, depth);
    return value;
  }
  if (first === 34 || text === "true" || text === "false" || text === "null"
    || (((first >= 48 && first <= 57) || first === 45 || first === 43 || first === 46) && NUMBER_LIKE.test(text))) {
    const value: unknown = JSON.parse(text);
    validate(value, depth);
    return value;
  }
  if (!bare(text)) throw new SyntaxError("Invalid bare text.");
  if (depth > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
  return text;
}

export function noteCell(raw: string, features: Set<RuleFeature> | undefined): void {
  if (raw === "") features?.add("empty");
  else if (raw.startsWith('"')) features?.add("quoted");
  else if (raw.startsWith("{") || raw.startsWith("[")) features?.add("json");
}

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

export function readNamedFields(cells: string[], start: number, row: JsonObject, rowDepth: number, features: Set<RuleFeature> | undefined): void {
  for (let column = start; column < cells.length; column++) {
    const rawCell = cells[column];
    if (rawCell === undefined) continue;
    const [key, raw] = readNamedCell(rawCell);
    noteCell(raw, features);
    set(row, key, readCell(raw, rowDepth + 1, features));
  }
}

export function cloneJson(value: JsonValue): JsonValue {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(cloneJson);
  const copy: JsonObject = {};
  for (const [key, item] of Object.entries(value)) set(copy, key, cloneJson(item));
  return copy;
}
