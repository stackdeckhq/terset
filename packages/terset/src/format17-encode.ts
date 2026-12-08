import { bare, fittedRules, type RuleFeature } from "./cell-syntax.ts";
import { keyText, matchEntry, NAMED_MARKER, quotedEnd, simpleSegment } from "./entry-syntax.ts";
import { dictCandidates, estimateTokens } from "./format17-dict.ts";
import { inlineFromJsonWithFlag, inlineTextWithFlag } from "./format17-inline.ts";
import { rules17 } from "./format17-rules.ts";
import {
  classifyHeader,
  hasChildHeading,
  isHoistedMeta,
  scanDocumentFeatures,
  type CandidateExtensions,
} from "./format17-scan.ts";
import type { JsonRoot } from "./terset.ts";

export type { CandidateExtensions };

export interface Encode17Steps {
  /** The 1.6 pipeline with Format 1.7 column choices. */
  compact: (value: JsonRoot) => string;
  /** True when text is also canonical output of a legacy format (1.0 through 1.6). */
  isLegacy: (value: JsonRoot, text: string, extensions: CandidateExtensions) => boolean;
}

const legacyRules = (features: ReadonlySet<RuleFeature>): string =>
  fittedRules.flatMap(([feature, sentence]) => features.has(feature) ? [sentence] : []).join(" ");

const framed = (raw: string): boolean => raw.startsWith("{") || raw.startsWith("[");

function inlineRaw(raw: string, state: { bareWords: boolean }): string {
  if (!framed(raw)) return raw;
  try {
    const inlined = inlineFromJsonWithFlag(raw);
    if (inlined.bareWords) state.bareWords = true;
    return inlined.text;
  } catch {
    return raw;
  }
}

function namedCell(cell: string, state: { bareWords: boolean }): string {
  const end = cell.startsWith('"') ? quotedEnd(cell) : cell.indexOf("=");
  if (end <= 0 || cell[end] !== "=") return cell;
  if (!cell.startsWith('"') && !simpleSegment(cell.slice(0, end))) return cell;
  return cell.slice(0, end + 1) + inlineRaw(cell.slice(end + 1), state);
}

function inlineTable(
  lines: string[],
  start: number,
  count: number,
  keyed: boolean,
  out: string[],
  state: { bareWords: boolean },
): number {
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
  const active = fields.map(classifyHeader).filter(meta => !isHoistedMeta(meta));
  const rawIds = !keyed && fields[0] === "id";
  out.push(header);
  for (const row of lines.slice(start + 1, start + 1 + count)) {
    out.push(row.split("\t").map((cell, position) => {
      const column = position - (keyed ? 1 : 0);
      if (column < 0 || (rawIds && column === 0)) return cell;
      const meta = active[column];
      if (meta === undefined) return namedCell(cell, state);
      return meta.kind === "templateOne" || meta.kind === "templateMid" || meta.kind === "iso"
        ? cell
        : inlineRaw(cell, state);
    }).join("\t"));
  }
  return start + 1 + count;
}

function inlineDocumentWithFlag(text: string): { text: string; bareWords: boolean } {
  const state = { bareWords: false };
  if (text === "{}") return { text, bareWords: false };
  const lines = text.split("\n");
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/u.exec(lines[0] ?? "") : null;
  const out: string[] = [];
  if (rootCount) {
    out.push(lines[0] ?? "");
    inlineTable(lines, 1, Number(rootCount[1]), false, out, state);
    return { text: out.join("\n"), bareWords: state.bareWords };
  }
  if (text.startsWith("[")) return inlineFromJsonWithFlag(text);
  let index = 0;
  while (index < lines.length) {
    const line = lines[index++] ?? "";
    const entry = matchEntry(line, true);
    const count = entry?.listCount ?? entry?.keyedCount;
    if (entry === null || count === undefined) {
      const rest = entry?.rest.slice(1) ?? "";
      out.push(framed(rest) ? line.slice(0, line.length - rest.length) + inlineRaw(rest, state) : line);
    } else {
      out.push(line);
      index = inlineTable(lines, index, Number(count), entry.keyedCount !== undefined, out, state);
    }
  }
  return { text: out.join("\n"), bareWords: state.bareWords };
}

/** Rewrite every JSON object or array in canonical legacy text as inline framing. */
export function inlineDocument(text: string): string {
  return inlineDocumentWithFlag(text).text;
}

/** Every root field on one line, nested values framed inline. */
function flatDocumentWithFeatures(value: JsonRoot): { text: string; features: Set<RuleFeature>; extensions: CandidateExtensions } {
  const features = new Set<RuleFeature>();
  const extensions: CandidateExtensions = { paths: false, children: false, compact16: false };
  if (Array.isArray(value)) {
    const inlined = inlineTextWithFlag(value);
    if (inlined.bareWords) features.add("inline");
    return { text: inlined.text, features, extensions };
  }
  const entries = Object.entries(value);
  if (!entries.length) return { text: "{}", features, extensions };
  const lines: string[] = [];
  for (const [key, child] of entries) {
    if (typeof child === "string") {
      if (bare(child)) lines.push(keyText(key) + ": " + child);
      else {
        features.add("quoted");
        lines.push(keyText(key) + ": " + JSON.stringify(child));
      }
    } else {
      const inlined = inlineTextWithFlag(child);
      if (inlined.bareWords) features.add("inline");
      lines.push(keyText(key) + ": " + inlined.text);
    }
  }
  return { text: lines.join("\n"), features, extensions };
}

interface Candidate {
  text: string;
  features: Set<RuleFeature>;
  extensions: CandidateExtensions;
}

function candidateRules(value: JsonRoot, candidate: Candidate, steps: Encode17Steps): string {
  const { text, features, extensions } = candidate;
  const only17 = features.has("dict") || features.has("inline") || features.has("iso");
  return only17 || !steps.isLegacy(value, text, extensions) ? rules17(features) : legacyRules(features);
}

/** Format 1.7: pick the cheapest framing by estimated payload plus rule tokens. */
export function encode17(value: JsonRoot, steps: Encode17Steps): string {
  const compactText = steps.compact(value);
  const compactCandidate: Candidate = { text: compactText, ...scanDocumentFeatures(compactText, false) };
  const candidates: Candidate[] = [];

  let inlineCandidate: Candidate | undefined;
  try {
    const inlined = inlineDocumentWithFlag(compactText);
    if (inlined.text !== compactText) {
      inlineCandidate = { text: inlined.text, ...scanDocumentFeatures(inlined.text, inlined.bareWords) };
    }
  } catch {
    // A rewrite that fails drops only its own candidate.
  }
  if (inlineCandidate) candidates.push(inlineCandidate);

  const flat = flatDocumentWithFeatures(value);
  if (flat.text !== compactText && flat.text !== inlineCandidate?.text) candidates.push(flat);

  let best: Candidate = compactCandidate;
  let bestCost = estimateTokens(best.text) + estimateTokens(candidateRules(value, best, steps));
  for (const candidate of candidates) {
    const next = estimateTokens(candidate.text) + estimateTokens(candidateRules(value, candidate, steps));
    if (next < bestCost) {
      best = candidate;
      bestCost = next;
    }
  }

  const dictTexts = dictCandidates(best.text);
  if (!dictTexts.length) return best.text;
  const dictFeatures = new Set(best.features);
  dictFeatures.add("dict");
  const dictRulesTokens = estimateTokens(rules17(dictFeatures));
  let finalText = best.text;
  for (const dictText of dictTexts) {
    if (dictText === finalText) continue;
    const next = estimateTokens(dictText) + dictRulesTokens;
    if (next < bestCost) {
      finalText = dictText;
      bestCost = next;
    }
  }
  return finalText;
}
