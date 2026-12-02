// The shape of src/generated/samples.json. Strict, so a stale or hand-edited file fails loudly.
import { z } from 'zod';

const SampleTextSchema = z.strictObject({
  pretty: z.string().min(1),
  compact: z.string().min(1),
  terset: z.string().min(1),
  rules: z.string(),
  rulesTokens: z.number().int().nonnegative(),
  toon: z.string().min(1),
  roundTrip: z.literal(true),
});

const DocExampleSchema = z.strictObject({ json: z.string().min(1), terset: z.string().min(1) });

/** One cheat sheet row on /docs: pretty JSON next to the encoder's output. */
const CheatRowSchema = z.strictObject({ id: z.string().min(1), json: z.string().min(1), terset: z.string().min(1) });

const TokenCount = z.number().int().positive();

/**
 * The /compare example: the same records as compact JSON, TOON's smaller form and Terset,
 * counted with o200k_base. The Terset count includes its rules line.
 */
const CompareSampleSchema = z.strictObject({
  json: z.string().min(1),
  toon: z.string().min(1),
  toonForm: z.enum(['comma', 'tab']),
  terset: z.string().min(1),
  rules: z.string().min(1),
  records: z.number().int().positive(),
  tokens: z.strictObject({ json: TokenCount, toon: TokenCount, terset: TokenCount, rules: TokenCount }),
});

export const GeneratedSamplesSchema = z.strictObject({
  rules: z.string().min(1),
  samples: z.strictObject({ orders: SampleTextSchema, servers: SampleTextSchema, config: SampleTextSchema }),
  compare: CompareSampleSchema,
  docExamples: z.strictObject({ users: DocExampleSchema, shipments: DocExampleSchema, rows: DocExampleSchema }),
  cheatSheet: z.array(CheatRowSchema).min(1),
  facts: z.strictObject({ fuzzObjects: z.number().int().positive(), runtimeDependencies: z.number().int().nonnegative() }),
});

export type GeneratedSamples = z.infer<typeof GeneratedSamplesSchema>;
export type SampleText = z.infer<typeof SampleTextSchema>;
export type CheatRow = z.infer<typeof CheatRowSchema>;
export type CompareSample = z.infer<typeof CompareSampleSchema>;
