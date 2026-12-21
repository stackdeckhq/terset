// encodeWithRules: encode() and rulesFor() in one pass. Kept apart from
// terset.ts so that file stays under the line limit.
import { object } from "./entry-syntax.ts";
import { validate, type RuleFeature } from "./cell-syntax.ts";
import { targetFormat, type EncodeOptions } from "./encode-options.ts";
import { encode17WithRules, type EncodedWithRules } from "./format17-encode.ts";
import { encodeValidated, legacyRules, readDocument, steps17, type JsonRoot } from "./terset.ts";

export type { EncodedWithRules };

/**
 * Encode once and return the text with its fitted rules. Equal to
 * `{ text: encode(value, options), rules: rulesFor(text) }` without decoding
 * the text again or re-encoding it for the canonical check.
 */
export function encodeWithRules(value: JsonRoot, options: EncodeOptions = {}): EncodedWithRules {
  const format = targetFormat(options);
  validate(value);
  if (!Array.isArray(value) && !object(value)) throw new TypeError("Terset requires a root object or array.");
  // Format 1.7 prices every candidate with its rules, so the winner's are kept.
  if (format === "1.7") return encode17WithRules(value, steps17);
  // Older formats only need the features their own output uses.
  const text = encodeValidated(value, format);
  const features = new Set<RuleFeature>();
  readDocument(text, features, false);
  return { text, rules: legacyRules(features) };
}
