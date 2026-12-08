import { utf8Bytes } from "./entry-syntax.ts";
import {
  INT_RE,
  ISO_UTC,
  STR_SEQ,
  TIME_UNITS,
  decodeTemplateInner,
  findTemplateForbidden,
  type ColumnModifier,
} from "./compact-decode.ts";
import { safeId } from "./table-encode.ts";
import type { JsonValue } from "./terset.ts";
import { isoMask, isoSavings, packIso } from "./format17-iso.ts";

// Format 1.7 shows a blank-cell default only for a clear majority of rows.
const DEFAULT_MIN_SHARE_17 = 0.6;
const DEFAULT_MIN_COUNT_17 = 3;
const dominant = (count: number, rows: number, profile17: boolean): boolean =>
  profile17 ? count >= DEFAULT_MIN_COUNT_17 && count >= DEFAULT_MIN_SHARE_17 * rows : count >= 2;

function encodeTemplateInner(inner: string, loneCheck?: (text: string) => boolean): string {
  if (safeId(inner) && !inner.startsWith('"') && (!loneCheck || !loneCheck(inner))) return inner;
  return JSON.stringify(inner);
}

function safeAffix(text: string, trimLeading: boolean, trimTrailing: boolean): string {
  let out = text;
  if (trimLeading) out = out.trimStart();
  if (trimTrailing) out = out.trimEnd();
  if (findTemplateForbidden(out) >= 0) return "";
  return out;
}

function findInteriorConstant(inners: string[]): string | undefined {
  if (inners.length < 3) return undefined;
  let base = inners[0] ?? "";
  for (let i = 1; i < inners.length; i++) {
    const s = inners[i] ?? "";
    if (s.length < base.length) base = s;
  }
  if (base.length < 5 || base.length > 128) return undefined;
  const second = inners[0] === base ? (inners[1] ?? "") : (inners[0] ?? "");
  let bestMid = "";
  for (let start = 0; start <= base.length - 4; start++) {
    const seed = base.slice(start, start + 4);
    if (seed.includes("|") || findTemplateForbidden(seed) >= 0) continue;
    if (!second.includes(seed)) continue;
    let end = start + 4;
    // Verify all inners contain `seed`
    let allHave = true;
    for (let k = 0; k < inners.length; k++) {
      if (!(inners[k] ?? "").includes(seed)) { allHave = false; break; }
    }
    if (!allHave) continue;
    while (end < base.length) {
      const cand = base.slice(start, end + 1);
      if (cand.includes("|") || findTemplateForbidden(cand) >= 0) break;
      let ok = true;
      for (let k = 0; k < inners.length; k++) {
        if (!(inners[k] ?? "").includes(cand)) { ok = false; break; }
      }
      if (!ok) break;
      end++;
    }
    const mid = base.slice(start, end);
    if (mid.length > bestMid.length) {
      // Ensure left part before first occurrence of `mid` never contains `|`
      let validSplit = true;
      for (let k = 0; k < inners.length; k++) {
        const s = inners[k] ?? "";
        const idx = s.indexOf(mid);
        if (idx < 0 || s.slice(0, idx).includes("|")) { validSplit = false; break; }
      }
      if (validSplit) bestMid = mid;
    }
  }
  return bestMid.length >= 4 ? bestMid : undefined;
}

function lcpLcs(strings: string[]): [prefix: string, suffix: string] {
  const firstStr = strings[0];
  if (strings.length < 2 || firstStr === undefined) return ["", ""];
  let prefix = firstStr;
  for (let i = 1; i < strings.length && prefix.length > 0; i++) {
    const s = strings[i] ?? "";
    let j = 0;
    const limit = Math.min(prefix.length, s.length);
    while (j < limit && prefix.charCodeAt(j) === s.charCodeAt(j)) j++;
    if (j > 0 && j < prefix.length) {
      const prev = prefix.charCodeAt(j - 1);
      if (prev >= 0xd800 && prev <= 0xdbff) j--;
    }
    prefix = prefix.slice(0, j);
  }
  const badPre = findTemplateForbidden(prefix);
  if (badPre >= 0) prefix = prefix.slice(0, badPre);
  if (prefix.length && prefix.trimStart().length !== prefix.length) prefix = "";

  let suffix = firstStr;
  for (let i = 1; i < strings.length && suffix.length > 0; i++) {
    const s = strings[i] ?? "";
    let j = 0;
    const limit = Math.min(suffix.length, s.length);
    while (j < limit && suffix.charCodeAt(suffix.length - 1 - j) === s.charCodeAt(s.length - 1 - j)) j++;
    if (j > 0 && j < suffix.length) {
      const startCode = suffix.charCodeAt(suffix.length - j);
      if (startCode >= 0xdc00 && startCode <= 0xdfff) j--;
    }
    suffix = suffix.slice(suffix.length - j);
  }
  for (;;) {
    const badSuf = findTemplateForbidden(suffix);
    if (badSuf < 0) break;
    suffix = suffix.slice(badSuf + 1);
  }
  if (suffix.length && suffix.trimEnd().length !== suffix.length) suffix = "";

  let minLen = firstStr.length;
  for (let i = 1; i < strings.length; i++) {
    const s = strings[i];
    if (s !== undefined && s.length < minLen) minLen = s.length;
  }
  if (prefix.length + suffix.length > minLen) {
    let keep = minLen - prefix.length;
    if (keep > 0 && keep < suffix.length) {
      const startCode = suffix.charCodeAt(suffix.length - keep);
      if (startCode >= 0xdc00 && startCode <= 0xdfff) keep--;
    }
    suffix = suffix.slice(suffix.length - keep);
  }
  prefix = safeAffix(prefix, true, false);
  suffix = safeAffix(suffix, false, true);
  return [prefix, suffix];
}

function detectSequence(values: Map<number, JsonValue>, rowCount: number): ColumnModifier | null {
  if (rowCount < 3 || values.size !== rowCount) return null;
  const v0 = values.get(0);
  const v1 = values.get(1);

  if (typeof v0 === "number" && typeof v1 === "number" && Number.isSafeInteger(v0) && Number.isSafeInteger(v1)) {
    const step = v1 - v0;
    if (step === 0 || !Number.isSafeInteger(step)) return null;
    for (let i = 2; i < rowCount; i++) {
      const expected = v0 + i * step;
      if (!Number.isSafeInteger(expected) || values.get(i) !== expected) return null;
    }
    return { kind: "seqInt", start: v0, step };
  }

  if (typeof v0 === "string" && typeof v1 === "string") {
    if (ISO_UTC.test(v0) && ISO_UTC.test(v1)) {
      const t0 = Date.parse(v0);
      const t1 = Date.parse(v1);
      const stepMs = t1 - t0;
      if (Number.isSafeInteger(t0) && stepMs > 0 && Number.isSafeInteger(stepMs)) {
        let ok = true;
        for (let i = 0; i < rowCount; i++) {
          const val = values.get(i);
          if (typeof val !== "string" || new Date(t0 + i * stepMs).toISOString() !== val) {
            ok = false;
            break;
          }
        }
        if (ok) {
          let stepLabel = `${stepMs}ms`;
          for (const [unit, unitMs] of TIME_UNITS) {
            if (stepMs % unitMs === 0) {
              stepLabel = `${stepMs / unitMs}${unit}`;
              break;
            }
          }
          return { kind: "seqIso", startMs: t0, stepMs, startText: v0, stepLabel };
        }
      }
    }

    const m0 = STR_SEQ.exec(v0);
    const m1 = STR_SEQ.exec(v1);
    if (m0 && m1 && m0[1] === m1[1] && m0[3] === m1[3]) {
      const prefix = m0[1] ?? "";
      const numStr0 = m0[2] ?? "";
      const suffix = m0[3] ?? "";
      const start = Number(numStr0);
      const next = Number(m1[2]);
      if (Number.isSafeInteger(start) && Number.isSafeInteger(next)) {
        const step = next - start;
        const pad = numStr0.length;
        if (step !== 0 && Number.isSafeInteger(step)) {
          let ok = true;
          for (let i = 0; i < rowCount; i++) {
            const cur = start + i * step;
            if (cur < 0 || !Number.isSafeInteger(cur)) { ok = false; break; }
            const expected = prefix + String(cur).padStart(pad, "0") + suffix;
            if (values.get(i) !== expected) { ok = false; break; }
          }
          if (ok) {
            const needsQuote = !safeId(v0) || v0.startsWith('"') || INT_RE.test(v0) || v0.includes(",") || ISO_UTC.test(v0);
            const startText = needsQuote ? JSON.stringify(v0) : v0;
            return { kind: "seqStr", prefix, start, pad, suffix, step, startText };
          }
        }
      }
    }
  }

  return null;
}

export function chooseColumnModifier(
  values: Map<number, JsonValue>,
  rowCount: number,
  writeCell: (value: JsonValue) => string,
  isRawId: boolean,
  allowHoist: boolean,
  loneCheck?: (text: string) => boolean,
  profile17 = false,
): ColumnModifier {
  if (rowCount < 3 || values.size < 2) return { kind: "none" };
  const allPresent = values.size === rowCount;

  if (allowHoist && allPresent) {
    const first = values.get(0);
    if (first !== undefined) {
      const firstJson = JSON.stringify(first);
      let allSame = true;
      for (let i = 1; i < rowCount; i++) {
        const cur = values.get(i);
        if (cur !== first && JSON.stringify(cur) !== firstJson) {
          allSame = false;
          break;
        }
      }
      if (allSame) {
        const encoded = writeCell(first);
        const headerAdd = 2 + utf8Bytes(encoded);
        const cellBytes = isRawId && typeof first === "string" ? utf8Bytes(first) : utf8Bytes(encoded);
        const saved = rowCount * (cellBytes + 1) - 1;
        if (saved > headerAdd) return { kind: "const", value: first, encoded };
      }
    }
  }

  if (allowHoist && allPresent) {
    const seq = detectSequence(values, rowCount);
    if (seq) {
      const headerAdd = utf8Bytes(formatModifier(seq));
      let rawTotal = 0;
      for (const v of values.values()) {
        rawTotal += (isRawId && typeof v === "string" ? utf8Bytes(v) : utf8Bytes(writeCell(v))) + 1;
      }
      if (rawTotal - 1 > headerAdd) return seq;
    }
  }

  let baseCellBytes = 0;
  const encodedCache: string[] = [];
  let allStrings = true;
  const presentStrings: string[] = [];
  for (let i = 0; i < rowCount; i++) {
    const v = values.get(i);
    if (v === undefined) continue;
    if (typeof v !== "string") allStrings = false;
    else presentStrings.push(v);
    const cell = isRawId && typeof v === "string" ? v : writeCell(v);
    encodedCache.push(cell);
    baseCellBytes += utf8Bytes(cell);
  }

  let best: ColumnModifier = { kind: "none" };
  let bestDelta = 0;

  if (allPresent) {
    const freq = new Map<string, { count: number; value: JsonValue }>();
    for (let i = 0; i < rowCount; i++) {
      const v = values.get(i);
      const cell = encodedCache[i];
      if (v === undefined || cell === undefined) continue;
      const entry = freq.get(cell);
      if (entry) entry.count++;
      else freq.set(cell, { count: 1, value: v });
    }
    let topCell = "";
    let topCount = 0;
    let topValue: JsonValue = null;
    for (const [cell, info] of freq) {
      if (info.count > topCount) {
        topCount = info.count;
        topCell = cell;
        topValue = info.value;
      }
    }
    if (dominant(topCount, rowCount, profile17) && topCell.length > 0) {
      const defEncoded = writeCell(topValue);
      if (!defEncoded.startsWith("=")) {
        const defBytes = utf8Bytes(defEncoded);
        let newCellBytes = 0;
        for (let i = 0; i < rowCount; i++) {
          const v = values.get(i);
          if (v === undefined) continue;
          const c = writeCell(v);
          if (c !== defEncoded) newCellBytes += utf8Bytes(c);
        }
        const delta = baseCellBytes - (newCellBytes + 1 + defBytes);
        if (delta > bestDelta) {
          bestDelta = delta;
          best = { kind: "default", value: topValue, encoded: defEncoded };
        }
      }
    }
  }

  if (allStrings && presentStrings.length >= 2) {
    const [prefix, suffix] = lcpLcs(presentStrings);
    const rawInners = presentStrings.map(s => s.slice(prefix.length, s.length - suffix.length));
    const inners = rawInners.map(s => encodeTemplateInner(s, loneCheck));
    let tmplCellBytes = 0;
    for (const cell of inners) tmplCellBytes += utf8Bytes(cell);
    const tmplHeaderAdd = 2 + utf8Bytes(prefix) + utf8Bytes(suffix);
    const tmplDelta = baseCellBytes - (tmplCellBytes + tmplHeaderAdd);
    if (tmplDelta > bestDelta) {
      bestDelta = tmplDelta;
      best = { kind: "template", prefix, mid: undefined, suffix, defaultInner: undefined, defaultRaw: undefined };
    }

    if (allPresent) {
      const freq = new Map<string, number>();
      for (const cell of inners) freq.set(cell, (freq.get(cell) ?? 0) + 1);
      let topRaw = "";
      let topCount = 0;
      for (const [cell, count] of freq) {
        if (count > topCount) { topCount = count; topRaw = cell; }
      }
      if (dominant(topCount, rowCount, profile17) && topRaw.length > 0 && !topRaw.includes("\t") && !topRaw.includes("\n") && !topRaw.includes("*")) {
        const topBytes = utf8Bytes(topRaw);
        const comboHeaderAdd = tmplHeaderAdd + 1 + topBytes;
        const comboCellBytes = tmplCellBytes - topCount * topBytes;
        const comboDelta = baseCellBytes - (comboCellBytes + comboHeaderAdd);
        if (comboDelta > bestDelta) {
          bestDelta = comboDelta;
          best = {
            kind: "template",
            prefix,
            mid: undefined,
            suffix,
            defaultInner: decodeTemplateInner(topRaw),
            defaultRaw: topRaw,
          };
        }
      }
    }

    // Try 2-slot interior constant template (~pre*mid*suf)
    const mid = findInteriorConstant(rawInners);
    if (mid !== undefined) {
      const twoCells = rawInners.map(s => {
        const idx = s.indexOf(mid);
        return encodeTemplateInner(`${s.slice(0, idx)}|${s.slice(idx + mid.length)}`, loneCheck);
      });
      let twoCellBytes = 0;
      for (const cell of twoCells) twoCellBytes += utf8Bytes(cell);
      const twoHeaderAdd = tmplHeaderAdd + 1 + utf8Bytes(mid);
      const twoDelta = baseCellBytes - (twoCellBytes + twoHeaderAdd);
      if (twoDelta > bestDelta) {
        bestDelta = twoDelta;
        best = { kind: "template", prefix, mid, suffix, defaultInner: undefined, defaultRaw: undefined };
      }
    }
    const mask = profile17 ? isoMask(presentStrings) : undefined;
    if (mask !== undefined && isoSavings(mask, baseCellBytes, presentStrings.length) > bestDelta) {
      best = { kind: "iso", mask, slots: mask.split("#").length - 1 };
    }
  }

  return best;
}

export function formatModifier(mod: ColumnModifier): string {
  switch (mod.kind) {
    case "none": return "";
    case "const": return `==${mod.encoded}`;
    case "seqInt": return mod.step === 1 ? `+=${mod.start}` : `+=${mod.start},${mod.step}`;
    case "seqStr": return mod.step === 1 ? `+=${mod.startText}` : `+=${mod.startText},${mod.step}`;
    case "seqIso": return `+=${mod.startText},${mod.stepLabel}`;
    case "template": {
      const body = mod.mid !== undefined ? `~${mod.prefix}*${mod.mid}*${mod.suffix}` : `~${mod.prefix}*${mod.suffix}`;
      return mod.defaultRaw !== undefined ? `${body}=${mod.defaultRaw}` : body;
    }
    case "default": return `=${mod.encoded}`;
    case "iso": return `@${mod.mask}`;
  }
}

export function encodeModifiedCell(value: JsonValue, mod: ColumnModifier, writeCell: (v: JsonValue) => string, loneCheck?: (text: string) => boolean): string {
  if (mod.kind === "default") {
    const encoded = writeCell(value);
    return encoded === mod.encoded ? "" : encoded;
  }
  if (mod.kind === "iso" && typeof value === "string") return packIso(mod.mask, value);
  if (mod.kind === "template") {
    if (typeof value !== "string") return writeCell(value);
    const inner = value.slice(mod.prefix.length, value.length - mod.suffix.length);
    const slot = mod.mid !== undefined
      ? (() => {
        const idx = inner.indexOf(mod.mid);
        return `${inner.slice(0, idx)}|${inner.slice(idx + mod.mid.length)}`;
      })()
      : inner;
    const encoded = encodeTemplateInner(slot, loneCheck);
    return mod.defaultRaw !== undefined && encoded === mod.defaultRaw ? "" : encoded;
  }
  return writeCell(value);
}
