import { KEY, MAX_ENTRY_SEGMENTS, MAX_HEADER_SEGMENTS, NAMED_MARKER, keyText, matchEntry, object, readKey, set, setEntryPath, setPath, utf8Bytes } from "./entry-syntax.ts";
import {
  DEPTH_ERROR,
  MAX_JSON_DEPTH,
  RULES,
  bare,
  cell,
  cloneJson,
  fittedRules,
  join,
  measured,
  noteCell,
  readCell,
  readNamedFields,
  render,
  validate,
  type RuleFeature,
  type Text,
} from "./cell-syntax.ts";
import { applyTemplate, decodeTemplateInner, generateSequenceValue, isHoisted, noteHeaderFeatures, parseHeaderCell } from "./compact-decode.ts";
import { safeId, table, type Compact16Stats } from "./table-encode.ts";
import { childTableCandidate } from "./child-table-encode.ts";
import { hasChildHeading, readChildTable } from "./child-table-decode.ts";
import { encode17, type Encode17Steps } from "./format17-encode.ts";
import { DICT_PREFIX, expandDict } from "./format17-dict.ts";
import { expandIso } from "./format17-iso.ts";
import { rules17 } from "./format17-rules.ts";
import { logRulesFor } from "./log.ts";

export { RULES };
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };
export type JsonRoot = JsonObject | JsonValue[];

const MIN_PATH_SAVINGS_BYTES = 256;
const MIN_CHILD_SAVINGS_BYTES = 256;
const MIN_COMPACT_SAVINGS_BYTES = 32;

/** Format version to write. The decoder accepts all eight versions. */
export type FormatVersion = "1.0" | "1.1" | "1.2" | "1.3" | "1.4" | "1.5" | "1.6" | "1.7";
export type LegacyFormat = Exclude<FormatVersion, "1.5" | "1.6" | "1.7">;
export type EncodeProfile = "compact" | "readable";
export interface EncodeOptions {
  /** "1.7" (default) adds inline framing, ISO packing, a dictionary and majority-only defaults. "1.6" adds column constants, sequences, templates, defaults, nullable and sparse nested flattening. "1.5" adds child tables. "1.4" adds break rows and column labels. "1.3" adds sparse columns. "1.2" adds paths. "1.1" uses named cells. "1.0" uses empty cells. */
  format?: FormatVersion;
  /** Select by intent instead of pinning a format. Defaults to compact. */
  profile?: EncodeProfile;
}
const PROFILES: readonly unknown[] = ["compact", "readable"] satisfies EncodeProfile[];
const FORMATS: readonly unknown[] = ["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"] satisfies FormatVersion[];

/** The rules needed by this canonical text or Log header. Rejects invalid text. */
export function rulesFor(text: string): string {
  if (typeof text === "string") {
    const firstLine = text.slice(0, text.indexOf("\n") === -1 ? text.length : text.indexOf("\n"));
    const lastCell = firstLine.slice(firstLine.lastIndexOf("\t") + 1);
    if (lastCell.startsWith("@log")) return logRulesFor(text);
  }
  const features = new Set<RuleFeature>();
  return parseDocument(text, features).v17 ? rules17(features) : legacyRules(features);
}

const legacyRules = (features: ReadonlySet<RuleFeature>): string =>
  fittedRules.flatMap(([feature, sentence]) => features.has(feature) ? [sentence] : []).join(" ");

// Candidates are priced with the rules rulesFor() returns: legacy rules for
// text that is also canonical legacy output, as readAnyVersion() decides.
const steps17: Encode17Steps = {
  compact: value => encodeCompact(value, true),
  read: text => {
    const features = new Set<RuleFeature>();
    const dict = text.startsWith(DICT_PREFIX);
    const { value } = readDocument(dict ? expandDict(text) : text, features, false);
    if (dict) features.add("dict");
    const only17 = dict || features.has("inline") || features.has("iso");
    return { value, rules: () => only17 || !readDocument(text, undefined, true).legacy ? rules17(features) : legacyRules(features) };
  },
};

function isNoncanonicalLegacy(result: JsonRoot, text: string, extensions: DocExtensions): boolean {
  return extensions.compact16 ? encodeValidated(result, "1.6") !== text
    : extensions.children ? encodeValidated(result, "1.5") !== text && encodeValidated(result, "1.6") !== text
    : encodeValidated(result, "1.4") !== text && encodeValidated(result, "1.6") !== text && encodeValidated(result, "1.3") !== text
    && (extensions.paths ? encodeValidated(result, "1.2") !== text
    : encodeValidated(result, "1.1") !== text && encodeValidated(result, "1.0") !== text);
}

function listTable(value: JsonValue, format: LegacyFormat, bytes?: number, writeCell = cell, compact16 = false, stats?: Compact16Stats) {
  if (!Array.isArray(value) || !value.every(object)) return null;
  bytes ??= utf8Bytes(JSON.stringify(value));
  const body = table(value, format, [], bytes, writeCell, compact16, stats);
  return body !== null && body.bytes < bytes ? body : null;
}

interface EntryPlan { json: Text; base: Text; entry: Text }

const slash = measured("/");
const lf = measured("\n");
const comma = measured(",");
const openObject = measured("{");
const closeObject = measured("}");
const valuePrefix = measured(": ");

function entryForm(name: Text, value: JsonValue, json: Text, format: LegacyFormat, writeCell: typeof cell, compact16 = false, stats?: Compact16Stats): Text {
  if (Array.isArray(value)) {
    const body = listTable(value, format, json.bytes, writeCell, compact16, stats);
    if (body !== null) return join([name, measured(`[${value.length}]:\n`), body]);
  }
  const fallback = join([name, valuePrefix, typeof value === "string" && bare(value) ? measured(value) : json]);
  if (!object(value)) return fallback;
  const keys = Object.keys(value);
  const rows = Object.values(value);
  if (keys.length < 2 || !keys.every(key => safeId(key) && !matchEntry(key)) || !rows.every(object)) return fallback;
  const body = table(rows, format, keys, fallback.bytes, writeCell, compact16, stats);
  if (body === null) return fallback;
  const keyed = join([name, measured(`{${keys.length}}:\n`), body]);
  return keyed.bytes < fallback.bytes ? keyed : fallback;
}

function planEntry(name: Text, value: JsonValue, remaining: number, format: LegacyFormat, compact: WeakMap<object, Text>, writeCell: typeof cell, compact16 = false, stats?: Compact16Stats): EntryPlan {
  const members = remaining > 0 && object(value) ? Object.entries(value) : [];
  let json: Text;
  let path: Text | undefined;
  if (members.length) {
    const fields: Text[] = [];
    const entries: Text[] = [];
    for (const [key, child] of members) {
      const quoted = JSON.stringify(key);
      const childName = join([name, slash, measured(KEY.test(key) ? key : quoted)]);
      const plan = planEntry(childName, child, remaining - 1, format, compact, writeCell, compact16, stats);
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
  const base = entryForm(name, value, json, format, writeCell, compact16, stats);
  return { json, base, entry: path && path.bytes < base.bytes ? path : base };
}

function encodeValidated(value: JsonRoot, format: FormatVersion): string {
  if (format === "1.7") return encode17(value, steps17);
  if (format !== "1.5" && format !== "1.6") return encodeLegacy(value, format);
  if (format === "1.5") {
    const base14 = encodeLegacy(value, "1.4");
    const child15 = childTableCandidate(value, base14, cell);
    return child15 !== base14 && utf8Bytes(base14) - utf8Bytes(child15) >= MIN_CHILD_SAVINGS_BYTES
      ? child15 : base14;
  }
  return encodeCompact(value, false);
}

function encodeCompact(value: JsonRoot, profile17: boolean): string {
  const stats: Compact16Stats = { used16: false, savedBytes: 0, profile17 };
  const base16 = encodeLegacy(value, "1.4", true, stats);
  const child16 = childTableCandidate(value, base16, cell, true, profile17);
  const usedChild16 = child16 !== base16 && utf8Bytes(base16) - utf8Bytes(child16) >= MIN_CHILD_SAVINGS_BYTES;
  const text16 = usedChild16 ? child16 : base16;
  if (!stats.used16 && !usedChild16) return text16;
  if (stats.savedBytes >= MIN_COMPACT_SAVINGS_BYTES * 2 && !usedChild16) return text16;
  const base14 = encodeLegacy(value, "1.4");
  const child15 = childTableCandidate(value, base14, cell);
  const text15 = child15 !== base14 && utf8Bytes(base14) - utf8Bytes(child15) >= MIN_CHILD_SAVINGS_BYTES
    ? child15 : base14;
  return utf8Bytes(text15) - utf8Bytes(text16) >= MIN_COMPACT_SAVINGS_BYTES ? text16 : text15;
}

/** Encode a JSON object or array as Terset text. */
export function encode(value: JsonRoot, options: EncodeOptions = {}): string {
  const given: unknown = options;
  if (typeof given !== "object" || given === null || Array.isArray(given)) throw new TypeError("Expected an options object.");
  const { format, profile } = options;
  if (format !== undefined && profile !== undefined) throw new TypeError("Pass either format or profile, not both.");
  if (profile !== undefined && !PROFILES.includes(profile)) throw new TypeError('profile must be "compact" or "readable".');
  if (format !== undefined && !FORMATS.includes(format)) throw new TypeError('format must be "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6" or "1.7".');
  validate(value);
  if (!Array.isArray(value) && !object(value)) throw new TypeError("Terset requires a root object or array.");
  return encodeValidated(value, format ?? (profile === "readable" ? "1.5" : "1.7"));
}

function encodeLegacy(value: JsonRoot, format: LegacyFormat, compact16 = false, stats?: Compact16Stats): string {
  if (Array.isArray(value)) {
    const body = listTable(value, format, undefined, cell, compact16, stats);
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
    planEntry(measured(keyText(key)), entry, MAX_ENTRY_SEGMENTS - 1, format, compact, writeCell, compact16, stats));
  const savings = plans.reduce((bytes, plan) => bytes + plan.base.bytes - plan.entry.bytes, 0);
  const usePaths = savings >= MIN_PATH_SAVINGS_BYTES;
  return plans.map(plan => render(usePaths ? plan.entry : plan.base)).join("\n");
}

interface DocExtensions {
  paths: boolean;
  children: boolean;
  compact16: boolean;
}

function readTable(lines: string[], start: number, count: number, keyed: boolean, rowDepth: number,
  features?: Set<RuleFeature>, extensions?: DocExtensions): JsonRoot {
  const rawHeader = lines[start];
  if (rawHeader === undefined) throw new SyntaxError("Missing table header.");
  const fields = rawHeader.split("\t");
  if (keyed && fields.shift() !== "@key") throw new SyntaxError("Missing @key marker.");
  const named = fields.at(-1) === NAMED_MARKER;
  if (named) fields.pop();
  if (!fields.length && !named) throw new SyntaxError("Missing table fields.");
  const readModCell = (raw: string) => readCell(raw, rowDepth + 1);
  const parsedHeaders = fields.map(field => {
    const parsed = parseHeaderCell(field, readModCell);
    if (parsed.path.length > MAX_HEADER_SEGMENTS) throw new SyntaxError("Maximum header path is 8 segments.");
    if (rowDepth + parsed.path.length > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
    return parsed;
  });
  const hasMod = noteHeaderFeatures(parsedHeaders, features);
  if (hasMod && extensions) extensions.compact16 = true;
  features?.add("table");
  if (named) features?.add("named");
  if (keyed) features?.add("keyed");
  const ids = !keyed && fields[0] === "id";
  if (ids) features?.add("id");
  if (start + 1 + count > lines.length) throw new SyntaxError("Row count mismatch.");
  const activeCount = parsedHeaders.reduce((n, p) => n + (isHoisted(p.modifier) ? 0 : 1), 0);
  const breaks = new Map<number, JsonObject>();
  if (named && !keyed && !hasMod && fields.length > 1) {
    for (let index = 0; index < count; index++) {
      const cells = (lines[start + 1 + index] ?? "").split("\t", fields.length);
      if (cells.length === fields.length) continue;
      const row: JsonObject = {};
      readNamedFields(cells, 0, row, rowDepth, features);
      breaks.set(index, row);
    }
  }
  const prefixes = breaks.size ? fields.map(field => field + "=") : [];
  if (breaks.size) {
    features?.add("empty");
    features?.add("breakRow");
  }
  const result: JsonRoot = keyed ? {} : [];
  const expected = activeCount + (keyed ? 1 : 0);
  const allowTrim = hasMod && !named;
  for (let index = 0; index < count; index++) {
    const breakRow = breaks.get(index);
    if (breakRow && Array.isArray(result)) {
      result.push(breakRow);
      continue;
    }
    const line = lines[start + 1 + index] ?? "";
    const cells = ((named && activeCount === 0 && !keyed) || (allowTrim && activeCount === 0 && !keyed)) && line === ""
      ? [] : (allowTrim && line === "" ? [] : line.split("\t"));
    if (allowTrim) {
      if (cells.length > expected) throw new SyntaxError("Wrong cell count.");
      while (cells.length < expected) cells.push("");
    } else if (named ? cells.length < expected : cells.length !== expected) {
      throw new SyntaxError("Wrong cell count.");
    }
    const entryKey = keyed ? cells.shift() : undefined;
    const row: JsonObject = {};
    let activeIdx = 0;
    for (let column = 0; column < parsedHeaders.length; column++) {
      const parsed = parsedHeaders[column];
      if (!parsed) continue;
      const mod = parsed.modifier;
      if (mod.kind === "const") {
        setPath(row, parsed.path, cloneJson(mod.value));
        continue;
      }
      if (mod.kind === "seqInt" || mod.kind === "seqStr" || mod.kind === "seqIso") {
        setPath(row, parsed.path, generateSequenceValue(mod, index));
        continue;
      }
      let raw = cells[activeIdx++] ?? "";
      if (raw === "") {
        if (mod.kind === "default") {
          setPath(row, parsed.path, cloneJson(mod.value));
          continue;
        }
        if (mod.kind === "template" && mod.defaultInner !== undefined) {
          setPath(row, parsed.path, applyTemplate(mod, mod.defaultInner));
          continue;
        }
        if (column === 0 && ids) throw new SyntaxError("Missing string id.");
        noteCell(raw, features);
        continue;
      }
      if (mod.kind === "template") {
        if (raw.startsWith('"')) features?.add("quoted");
        const inner = decodeTemplateInner(raw);
        setPath(row, parsed.path, applyTemplate(mod, inner));
        continue;
      }
      if (mod.kind === "iso") {
        setPath(row, parsed.path, expandIso(mod, raw));
        continue;
      }
      if (mod.kind === "default") {
        noteCell(raw, features);
        setPath(row, parsed.path, readCell(raw, rowDepth + parsed.path.length, features));
        continue;
      }
      if (parsed.nullableParentDepth >= 0 && raw === "null") {
        setPath(row, parsed.path.slice(0, parsed.nullableParentDepth + 1), null);
        continue;
      }
      const prefix = prefixes[column];
      if (prefix !== undefined && raw.startsWith(prefix)) {
        if (column === 0) throw new SyntaxError("Unexpected label in first column.");
        raw = raw.slice(prefix.length);
        features?.add("labeledCell");
      }
      if (!(column === 0 && ids)) noteCell(raw, features);
      setPath(row, parsed.path, column === 0 && ids ? raw : readCell(raw, rowDepth + parsed.path.length, features));
    }
    readNamedFields(cells, activeCount, row, rowDepth, features);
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

function readDocument(text: string, features?: Set<RuleFeature>, check = true): { value: JsonRoot; legacy: boolean } {
  const lines = text.split("\n");
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/.exec(lines[0] ?? "") : null;
  let result: JsonRoot;
  const extensions: DocExtensions = { paths: false, children: false, compact16: false };
  function readBlock(start: number, count: number, keyed: boolean, rowDepth: number): { value: JsonRoot; next: number } {
    if (!hasChildHeading(lines[start])) {
      return { value: readTable(lines, start, count, keyed, rowDepth, features, extensions), next: start + count + 1 };
    }
    const block = readChildTable(lines, start, count, keyed, rowDepth,
      (rows, start, count, keyed, rowDepth) => readTable(rows, start, count, keyed, rowDepth, features, extensions));
    extensions.children = true;
    features?.add("child");
    if (block.tagged) features?.add("childTag");
    return block;
  }
  if (rootCount) {
    const count = readCount(rootCount[1] ?? "");
    const block = readBlock(1, count, false, 1);
    result = block.value;
    if (lines.length !== block.next) throw new SyntaxError("Row count mismatch.");
  } else if (text === "{}") result = {};
  else if (text.startsWith("[")) {
    const parsed = readCell(text, 0, features);
    if (!Array.isArray(parsed)) throw new SyntaxError("Expected a JSON array.");
    result = parsed;
  } else {
    result = {};
    const parents = new WeakSet<JsonObject>();
    let index = 0;
    while (index < lines.length) {
      const match = matchEntry(lines[index++] ?? "", true);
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
        const count = readCount(match.listCount ?? match.keyedCount ?? "");
        const block = readBlock(index, count, match.keyedCount !== undefined, path.length + 1);
        value = block.value;
        index = block.next;
      } else {
        if (!rest.startsWith(" ")) throw new SyntaxError("Expected scalar field.");
        if (rest.slice(1).startsWith('"')) features?.add("quoted");
        value = readCell(rest.slice(1), path.length, features);
      }
      setEntryPath(result, path, value, parents);
    }
  }
  if (!check) return { value: result, legacy: false };
  return { value: result, legacy: !isNoncanonicalLegacy(result, text, extensions) };
}

/** Strict canonical decoder. Rejected text always raises SyntaxError. */
export function decode(text: string): JsonRoot {
  return parseDocument(text).value;
}

// Legacy text is accepted as before. Text with Format 1.7 syntax, or text
// that only the 1.7 encoder writes, must equal the 1.7 encoding of its value.
function readAnyVersion(text: string, features = new Set<RuleFeature>()): { value: JsonRoot; v17: boolean } {
  const dict = text.startsWith(DICT_PREFIX);
  const { value, legacy } = readDocument(dict ? expandDict(text) : text, features, !dict);
  if (dict) features.add("dict");
  if (legacy && !features.has("inline") && !features.has("iso")) return { value, v17: false };
  if (encode17(value, steps17) !== text) throw new SyntaxError("Noncanonical Terset text.");
  return { value, v17: true };
}

function parseDocument(text: string, features?: Set<RuleFeature>): { value: JsonRoot; v17: boolean } {
  if (typeof text !== "string") throw new TypeError("Expected Terset text.");
  try {
    return readAnyVersion(text, features);
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) {
      throw new SyntaxError(error.message, { cause: error });
    }
    throw error;
  }
}
