import { bare, readCell } from "./cell-syntax.ts";
import { hasChildHeading } from "./child-table-decode.ts";
import { isHoisted, parseHeaderCell } from "./compact-decode.ts";
import { keyText, matchEntry, NAMED_MARKER, quotedEnd, simpleSegment } from "./entry-syntax.ts";
import { dictCandidates, estimateTokens } from "./format17-dict.ts";
import { inlineFromJson, inlineText } from "./format17-inline.ts";
import type { JsonRoot } from "./terset.ts";

export interface Encode17Steps {
  /** The 1.6 pipeline with Format 1.7 column choices. */
  compact: (value: JsonRoot) => string;
  /** Value of a 1.7 text, read without the canonical check, and the rules rulesFor() would return for it. */
  read: (text: string) => { value: JsonRoot; rules: () => string };
}

const framed = (raw: string): boolean => raw.startsWith("{") || raw.startsWith("[");
// A framed cell that is not JSON is left as written; the read-back check in
// cost() rejects any candidate that would change the value.
function inlineRaw(raw: string): string {
  if (!framed(raw)) return raw;
  try {
    return inlineFromJson(raw);
  } catch {
    return raw;
  }
}

function namedCell(cell: string): string {
  const end = cell.startsWith('"') ? quotedEnd(cell) : cell.indexOf("=");
  if (end <= 0 || cell[end] !== "=") return cell;
  if (!cell.startsWith('"') && !simpleSegment(cell.slice(0, end))) return cell;
  return cell.slice(0, end + 1) + inlineRaw(cell.slice(end + 1));
}

function inlineTable(lines: string[], start: number, count: number, keyed: boolean, out: string[]): number {
  const header = lines[start] ?? "";
  if (hasChildHeading(header)) {
    let next = start + 1;
    for (let row = 0; row <= count; row++) {
      while (lines[next]?.startsWith(" ")) next++;
      if (row < count) next++;
    }
    for (let line = start; line < next; line++) out.push(lines[line] ?? "");
    return next;
  }
  const fields = header.split("\t").slice(keyed ? 1 : 0);
  if (fields.at(-1) === NAMED_MARKER) fields.pop();
  const active = fields.map(field => parseHeaderCell(field, raw => readCell(raw)).modifier).filter(mod => !isHoisted(mod));
  const rawIds = !keyed && fields[0] === "id";
  out.push(header);
  for (const row of lines.slice(start + 1, start + 1 + count)) {
    out.push(row.split("\t").map((cell, position) => {
      const column = position - (keyed ? 1 : 0);
      if (column < 0 || (rawIds && column === 0)) return cell;
      const mod = active[column];
      if (mod === undefined) return namedCell(cell);
      return mod.kind === "template" || mod.kind === "iso" ? cell : inlineRaw(cell);
    }).join("\t"));
  }
  return start + 1 + count;
}

/** Rewrite every JSON object or array in canonical legacy text as inline framing. */
export function inlineDocument(text: string): string {
  if (text === "{}") return text;
  const lines = text.split("\n");
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/u.exec(lines[0] ?? "") : null;
  const out: string[] = [];
  if (rootCount) {
    out.push(lines[0] ?? "");
    inlineTable(lines, 1, Number(rootCount[1]), false, out);
    return out.join("\n");
  }
  if (text.startsWith("[")) return inlineFromJson(text);
  let index = 0;
  while (index < lines.length) {
    const line = lines[index++] ?? "";
    const entry = matchEntry(line, true);
    const count = entry?.listCount ?? entry?.keyedCount;
    if (entry === null || count === undefined) {
      const rest = entry?.rest.slice(1) ?? "";
      out.push(framed(rest) ? line.slice(0, line.length - rest.length) + inlineFromJson(rest) : line);
    } else {
      out.push(line);
      index = inlineTable(lines, index, Number(count), entry.keyedCount !== undefined, out);
    }
  }
  return out.join("\n");
}

// A rewrite that fails drops only its own candidate.
function inlineOrCompact(compact: string): string {
  try {
    return inlineDocument(compact);
  } catch {
    return compact;
  }
}

/** Every root field on one line, nested values framed inline. */
function flatDocument(value: JsonRoot): string {
  if (Array.isArray(value)) return inlineText(value);
  const entries = Object.entries(value);
  if (!entries.length) return "{}";
  const scalar = (text: string): string => bare(text) ? text : JSON.stringify(text);
  return entries.map(([key, child]) => keyText(key) + ": " + (typeof child === "string" ? scalar(child) : inlineText(child))).join("\n");
}

/** The text encode() writes and the rules rulesFor() returns for it. */
export interface EncodedWithRules {
  /** Same as encode(value, options). */
  text: string;
  /** Same as rulesFor(text). */
  rules: string;
}

// Estimated payload plus rule tokens. A candidate that does not read back to
// the input value is never chosen.
function price(text: string, json: string, steps: Encode17Steps): { cost: number; rules: string } | null {
  try {
    const read = steps.read(text);
    if (JSON.stringify(read.value) !== json) return null;
    const rules = read.rules();
    return { cost: estimateTokens(text) + estimateTokens(rules), rules };
  } catch {
    return null;
  }
}

type PricedCandidate = EncodedWithRules & { readonly cost: number };

function cheapest(texts: Iterable<string>, json: string, steps: Encode17Steps, initial?: PricedCandidate): PricedCandidate {
  let best = initial;
  for (const text of texts) {
    if (text === best?.text) continue;
    const next = price(text, json, steps);
    if (next !== null && (best === undefined || next.cost < best.cost)) {
      best = { text, rules: next.rules, cost: next.cost };
    }
  }
  if (best === undefined) throw new Error("No Format 1.7 candidate.");
  return best;
}

/** Format 1.7 text with its rules, kept from the pricing that chose it. */
export function encode17WithRules(value: JsonRoot, steps: Encode17Steps): EncodedWithRules {
  const json = JSON.stringify(value);
  const compact = steps.compact(value);
  const base = cheapest(new Set([compact, inlineOrCompact(compact), flatDocument(value)]), json, steps);
  const winner = cheapest(dictCandidates(base.text), json, steps, base);
  return { text: winner.text, rules: winner.rules };
}

/** Format 1.7: pick the cheapest framing by estimated payload plus rule tokens. */
export function encode17(value: JsonRoot, steps: Encode17Steps): string {
  return encode17WithRules(value, steps).text;
}
