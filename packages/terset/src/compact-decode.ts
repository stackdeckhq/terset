import { quotedEnd, readKey, simpleSegment } from "./entry-syntax.ts";
import { safeId } from "./table-encode.ts";
import type { JsonValue } from "./terset.ts";
import type { RuleFeature } from "./cell-syntax.ts";
import { parseIsoMask, type IsoModifier } from "./format17-iso.ts";

export type ColumnModifier =
  | { kind: "none" }
  | { kind: "const"; value: JsonValue; encoded: string }
  | { kind: "seqInt"; start: number; step: number }
  | { kind: "seqStr"; prefix: string; start: number; pad: number; suffix: string; step: number; startText: string }
  | { kind: "seqIso"; startMs: number; stepMs: number; startText: string; stepLabel: string }
  | { kind: "template"; prefix: string; mid: string | undefined; suffix: string; defaultInner: string | undefined; defaultRaw: string | undefined }
  | { kind: "default"; value: JsonValue; encoded: string }
  | IsoModifier;

/** Index of the first forbidden template affix character, or -1. */
export function findTemplateForbidden(text: string): number {
  const len = text.length;
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f || code === 0x85 || code === 0x2028 || code === 0x2029
      || code === 42 || code === 61 || code === 126) { // *, =, ~
      return i;
    }
    if (code >= 0xd800 && code <= 0xdfff) {
      if (code <= 0xdbff && i + 1 < len) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) { i++; continue; }
      }
      return i;
    }
  }
  return -1;
}
export const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export const STR_SEQ = /^(.*?)(\d+)([^0-9]*)$/;
export const INT_RE = /^-?(?:0|[1-9]\d*)$/;
const ISO_STEP = /^([1-9]\d*)(ms|s|m|h|d)$/;

export const TIME_UNITS: readonly [suffix: string, ms: number][] = [
  ["d", 86_400_000],
  ["h", 3_600_000],
  ["m", 60_000],
  ["s", 1_000],
  ["ms", 1],
];

export function isHoisted(mod: ColumnModifier): boolean {
  return mod.kind === "const" || mod.kind === "seqInt" || mod.kind === "seqStr" || mod.kind === "seqIso";
}

export function decodeTemplateInner(raw: string): string {
  if (raw.startsWith('"')) {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "string") throw new SyntaxError("Invalid template cell.");
    return parsed;
  }
  if (!safeId(raw)) throw new SyntaxError("Invalid bare text.");
  return raw;
}

export function applyTemplate(mod: Extract<ColumnModifier, { kind: "template" }>, inner: string): string {
  if (mod.mid === undefined) return mod.prefix + inner + mod.suffix;
  const bar = inner.indexOf("|");
  if (bar < 0) throw new SyntaxError("Invalid two-slot template cell.");
  return mod.prefix + inner.slice(0, bar) + mod.mid + inner.slice(bar + 1) + mod.suffix;
}

export function generateSequenceValue(mod: Extract<ColumnModifier, { kind: "seqInt" | "seqStr" | "seqIso" }>, index: number): JsonValue {
  if (mod.kind === "seqInt") {
    const v = mod.start + index * mod.step;
    if (!Number.isSafeInteger(v)) throw new SyntaxError("Sequence value out of safe integer range.");
    return v;
  }
  if (mod.kind === "seqIso") {
    return new Date(mod.startMs + index * mod.stepMs).toISOString();
  }
  const cur = mod.start + index * mod.step;
  if (cur < 0 || !Number.isSafeInteger(cur)) throw new SyntaxError("Sequence value out of range.");
  return mod.prefix + String(cur).padStart(mod.pad, "0") + mod.suffix;
}

export interface ParsedHeaderCell {
  base: string;
  path: string[];
  nullableParentDepth: number;
  modifier: ColumnModifier;
}

type HeaderTrie = Map<string, HeaderTrie | true>;

function checkHeaderPaths(paths: readonly string[][]): void {
  const trie: HeaderTrie = new Map();
  for (const path of paths) {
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
}

/** Record the rule features of parsed headers, reject conflicting paths, and report any modifier. */
export function noteHeaderFeatures(headers: readonly ParsedHeaderCell[], features: Set<RuleFeature> | undefined): boolean {
  let hasMod = false;
  for (const { nullableParentDepth, modifier } of headers) {
    if (nullableParentDepth >= 0) {
      hasMod = true;
      features?.add("nullableNested");
    }
    const kind = modifier.kind;
    if (kind === "none") continue;
    hasMod = true;
    if (kind === "const") features?.add("constCol");
    else if (kind === "seqInt" || kind === "seqStr" || kind === "seqIso") features?.add("seqCol");
    else if (kind === "template") {
      features?.add("templateCol");
      features?.add(modifier.mid === undefined ? "templateOne" : "templateMid");
      if (modifier.defaultRaw !== undefined) features?.add("defaultCol");
    } else features?.add(kind === "iso" ? "iso" : "defaultCol");
  }
  if (headers.some(({ path }) => path.length > 1)) features?.add("nested");
  checkHeaderPaths(headers.map(({ path }) => path));
  return hasMod;
}

export function parseHeaderCell(raw: string, readCellValue: (text: string) => JsonValue): ParsedHeaderCell {
  let baseEnd: number;
  let path: string[];
  let nullableParentDepth = -1;

  if (raw.startsWith('"')) {
    baseEnd = quotedEnd(raw);
    if (baseEnd < 0) throw new SyntaxError("Invalid header.");
    path = [readKey(raw.slice(0, baseEnd))];
  } else {
    let pos = 0;
    while (pos < raw.length) {
      const ch = raw[pos];
      if (ch === "=" || ch === "+" || ch === "~" || ch === "@") break;
      pos++;
    }
    baseEnd = pos;
    const baseStr = raw.slice(0, baseEnd);
    if (!baseStr) throw new SyntaxError("Invalid header.");
    if (baseStr.includes("?.")) {
      const parts = baseStr.split(".");
      path = [];
      for (let i = 0; i < parts.length; i++) {
        let seg = parts[i] ?? "";
        if (seg.endsWith("?")) {
          if (i === parts.length - 1 || nullableParentDepth !== -1) throw new SyntaxError("Invalid header.");
          seg = seg.slice(0, -1);
          nullableParentDepth = i;
        }
        if (!simpleSegment(seg)) throw new SyntaxError("Invalid header.");
        path.push(seg);
      }
    } else {
      path = baseStr.split(".");
      if (!path.every(simpleSegment)) throw new SyntaxError("Invalid header.");
    }
  }

  const base = raw.slice(0, baseEnd);
  const rest = raw.slice(baseEnd);
  if (rest === "") return { base, path, nullableParentDepth, modifier: { kind: "none" } };

  if (rest.startsWith("@")) {
    if (nullableParentDepth >= 0) throw new SyntaxError("Invalid ISO header.");
    return { base, path, nullableParentDepth, modifier: parseIsoMask(rest.slice(1)) };
  }

  if (rest.startsWith("==")) {
    const valRaw = rest.slice(2);
    if (!valRaw) throw new SyntaxError("Invalid constant header.");
    const value = readCellValue(valRaw);
    return { base, path, nullableParentDepth, modifier: { kind: "const", value, encoded: valRaw } };
  }

  if (rest.startsWith("+=")) {
    const spec = rest.slice(2);
    if (!spec) throw new SyntaxError("Invalid sequence header.");
    return { base, path, nullableParentDepth, modifier: parseSequenceSpec(spec) };
  }

  if (rest.startsWith("~")) {
    const body = rest.slice(1);
    const star = body.indexOf("*");
    if (star < 0) throw new SyntaxError("Invalid template header.");
    const prefix = body.slice(0, star);
    const afterStar = body.slice(star + 1);
    const star2 = afterStar.indexOf("*");
    let mid: string | undefined;
    let tail: string;
    if (star2 >= 0) {
      mid = afterStar.slice(0, star2);
      tail = afterStar.slice(star2 + 1);
      if (mid.length < 4 || mid.includes("|") || findTemplateForbidden(mid) >= 0) {
        throw new SyntaxError("Invalid template header.");
      }
      if (tail.includes("*")) throw new SyntaxError("Invalid template header.");
    } else {
      tail = afterStar;
    }
    const eq = tail.indexOf("=");
    const suffix = eq < 0 ? tail : tail.slice(0, eq);
    const defaultRaw = eq < 0 ? undefined : tail.slice(eq + 1);
    if (findTemplateForbidden(prefix) >= 0 || findTemplateForbidden(suffix) >= 0) {
      throw new SyntaxError("Invalid template header.");
    }
    if (defaultRaw !== undefined && defaultRaw === "") throw new SyntaxError("Invalid template default.");
    const defaultInner = defaultRaw !== undefined ? decodeTemplateInner(defaultRaw) : undefined;
    return { base, path, nullableParentDepth, modifier: { kind: "template", prefix, mid, suffix, defaultInner, defaultRaw } };
  }

  if (rest.startsWith("=")) {
    const defRaw = rest.slice(1);
    if (!defRaw) throw new SyntaxError("Invalid default header.");
    const value = readCellValue(defRaw);
    return { base, path, nullableParentDepth, modifier: { kind: "default", value, encoded: defRaw } };
  }

  throw new SyntaxError("Invalid header.");
}

function parseSequenceSpec(spec: string): Extract<ColumnModifier, { kind: "seqInt" | "seqStr" | "seqIso" }> {
  let startPart: string;
  let stepPart: string | undefined;

  if (spec.startsWith('"')) {
    const end = quotedEnd(spec);
    if (end < 0) throw new SyntaxError("Invalid sequence header.");
    startPart = spec.slice(0, end);
    const tail = spec.slice(end);
    if (tail !== "") {
      if (!tail.startsWith(",")) throw new SyntaxError("Invalid sequence header.");
      stepPart = tail.slice(1);
    }
    const parsed: unknown = JSON.parse(startPart);
    if (typeof parsed !== "string") throw new SyntaxError("Invalid sequence header.");
    return buildStringSeq(parsed, startPart, stepPart);
  }

  const comma = spec.lastIndexOf(",");
  if (comma >= 0) {
    startPart = spec.slice(0, comma);
    stepPart = spec.slice(comma + 1);
  } else {
    startPart = spec;
  }

  if (INT_RE.test(startPart)) {
    const start = Number(startPart);
    if (!Number.isSafeInteger(start)) throw new SyntaxError("Invalid sequence start.");
    const step = stepPart === undefined ? 1 : parseStepInt(stepPart);
    return { kind: "seqInt", start, step };
  }

  if (ISO_UTC.test(startPart) && stepPart !== undefined) {
    const isoMatch = ISO_STEP.exec(stepPart);
    if (isoMatch) {
      const amount = Number(isoMatch[1]);
      const unit = isoMatch[2];
      const found = TIME_UNITS.find(([u]) => u === unit);
      if (found) {
        const startMs = Date.parse(startPart);
        const stepMs = amount * found[1];
        if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(stepMs) || stepMs <= 0) {
          throw new SyntaxError("Invalid timestamp sequence.");
        }
        return { kind: "seqIso", startMs, stepMs, startText: startPart, stepLabel: stepPart };
      }
    }
  }

  if (!safeId(startPart)) throw new SyntaxError("Invalid sequence header.");
  return buildStringSeq(startPart, startPart, stepPart);
}

function parseStepInt(text: string): number {
  if (!INT_RE.test(text)) throw new SyntaxError("Invalid sequence step.");
  const step = Number(text);
  if (!Number.isSafeInteger(step) || step === 0) throw new SyntaxError("Invalid sequence step.");
  return step;
}

function buildStringSeq(startVal: string, startText: string, stepPart: string | undefined): Extract<ColumnModifier, { kind: "seqStr" }> {
  const match = STR_SEQ.exec(startVal);
  if (!match) throw new SyntaxError("Invalid string sequence start.");
  const prefix = match[1] ?? "";
  const numStr = match[2] ?? "";
  const suffix = match[3] ?? "";
  const start = Number(numStr);
  if (!Number.isSafeInteger(start)) throw new SyntaxError("Invalid string sequence start.");
  const step = stepPart === undefined ? 1 : parseStepInt(stepPart);
  return { kind: "seqStr", prefix, start, pad: numStr.length, suffix, step, startText };
}

export function hasHeaderModifier(raw: string): boolean {
  if (raw.startsWith('"')) {
    const end = quotedEnd(raw);
    return end >= 0 && end < raw.length;
  }
  return raw.includes("=") || raw.includes("+") || raw.includes("~") || raw.includes("@") || raw.includes("?.");
}
