import { z } from 'zod';

const Count = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const CountOrZero = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const StaticRulesCaseSchema = z.strictObject({
  name: z.string().min(1),
  /** Compact JSON, JSON.stringify(value). */
  json: Count,
  /** encode(value) with default options, without any rules. */
  tersetData: Count,
  /** rulesFor(encode(value)). Zero when the text needs no rules. */
  rulesFor: CountOrZero,
});
export type StaticRulesCase = z.infer<typeof StaticRulesCaseSchema>;

export const StaticRulesFileSchema = z.strictObject({
  tokenizer: z.literal('o200k_base'),
  /** staticRules() with default options, and with the readable profile. */
  staticRules: z.strictObject({ default: Count, readable: Count }),
  /** The sample cases from count-cases.json, in file order. */
  cases: z.array(StaticRulesCaseSchema).min(1),
});
export type StaticRulesFile = z.infer<typeof StaticRulesFileSchema>;
