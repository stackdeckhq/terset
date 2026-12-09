import { z } from 'zod';
import { HEALTH_ACCURACY_FORMATS } from './accuracy-ids.ts';
import { Real400AccuracyFileSchema } from './real-400-accuracy-schema.ts';

export { HEALTH_ACCURACY_FORMATS };

const Count = z.number().int().nonnegative();
const Format = z.enum(HEALTH_ACCURACY_FORMATS);
const Real400 = Real400AccuracyFileSchema.shape;
const Run = Real400.publishedRuns.element.pick({ runId: true, runOn: true, publishedPath: true });
const Score = z.strictObject({
  correct: Count.max(120),
  total: z.literal(120),
  /** Wilson 95% interval, as a share of 1. */
  low: z.number().min(0).max(1),
  high: z.number().min(0).max(1),
  inputTokens: Count.positive(),
  outputTokens: Count,
  totalCost: z.number().positive(),
});
const Paired = Real400.models.element.shape.paired.element.extend({ total: z.literal(120) });

/** The Health MCP accuracy run: one model answering the 120 frozen health questions in each format. */
export const HealthAccuracyFileSchema = z.strictObject({
  suite: z.literal('health'),
  tersetFormat: z.literal('1.7'),
  questions: z.literal(120),
  perCallMaxOutputTokens: z.literal(2048),
  /** Exact o200k_base counts of the submitted prompt, without the CLI harness context. */
  inputTokensFrom: z.literal('o200k_base'),
  publishedRun: Run,
  model: z.strictObject({
    id: z.string().min(1),
    name: z.string().min(1),
    inputPerMillion: z.number().positive(),
    outputPerMillion: z.number().positive(),
    priceReadOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  }),
  scores: z.record(Format, Score),
  datasetScores: z.array(z.strictObject({
    dataset: z.string().min(1),
    questions: z.literal(20),
    correct: z.record(Format, Count.max(20)),
  })).length(6),
  /** Terset against compact JSON and TOON, on the same questions. */
  paired: z.array(Paired).length(2),
});

export type HealthAccuracyFile = z.infer<typeof HealthAccuracyFileSchema>;
export type HealthAccuracyFormat = (typeof HEALTH_ACCURACY_FORMATS)[number];
