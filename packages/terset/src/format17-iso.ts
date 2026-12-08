import { utf8Bytes } from "./entry-syntax.ts";

// Format 1.7 ISO-8601 column packing. A header col@mask keeps the characters
// every row shares and writes # where digits vary. Each cell holds only the
// varying digits, in order. Masks cover dates, times, fractions and offsets.
export interface IsoModifier { kind: "iso"; mask: string; slots: number }

const ISO = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/u;
const MASK = /^[0-9#TZ:.+-]+$/u;
const DIGITS = /^\d+$/u;
const MIN_ROWS = 3;

const isDigit = (code: number): boolean => code >= 48 && code <= 57;

/** The shared mask for ISO strings of one shape, or undefined. */
export function isoMask(values: readonly string[]): string | undefined {
  const first = values[0];
  if (first === undefined || values.length < MIN_ROWS) return undefined;
  if (!values.every(value => value.length === first.length && ISO.test(value))) return undefined;
  let mask = "";
  for (let i = 0; i < first.length; i++) {
    const code = first.charCodeAt(i);
    const ch = first.charAt(i);
    if (!isDigit(code)) {
      if (!values.every(value => value.charAt(i) === ch)) return undefined;
      mask += ch;
    } else {
      if (values.every(value => value.charAt(i) === ch)) mask += ch;
      else if (values.every(value => isDigit(value.charCodeAt(i)))) mask += "#";
      else return undefined;
    }
  }
  return mask.includes("#") ? mask : undefined;
}

export function packIso(mask: string, value: string): string {
  let digits = "";
  for (let i = 0; i < mask.length; i++) if (mask[i] === "#") digits += value.charAt(i);
  return digits;
}

export function expandIso(mod: IsoModifier, raw: string): string {
  if (raw.length !== mod.slots || !DIGITS.test(raw)) throw new SyntaxError("Invalid packed ISO cell.");
  let index = 0;
  let value = "";
  for (const ch of mod.mask) value += ch === "#" ? raw.charAt(index++) : ch;
  if (!ISO.test(value)) throw new SyntaxError("Invalid packed ISO cell.");
  return value;
}

export function parseIsoMask(mask: string): IsoModifier {
  const slots = mask.split("#").length - 1;
  if (!MASK.test(mask) || slots === 0) throw new SyntaxError("Invalid ISO header.");
  return { kind: "iso", mask, slots };
}

/** Bytes saved by packing these cells, after the header cost. */
export function isoSavings(mask: string, cellBytes: number, present: number): number {
  const slots = mask.split("#").length - 1;
  return cellBytes - slots * present - 1 - utf8Bytes(mask);
}
