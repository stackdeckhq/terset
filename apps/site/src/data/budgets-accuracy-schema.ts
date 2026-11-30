import { z } from 'zod';
import { BUDGETS_FORMATS } from './accuracy-ids.ts';
import { REAL_ACCURACY_MODELS } from './real-accuracy-schema.ts';
import { Real400AccuracyFileSchema } from './real-400-accuracy-schema.ts';

const Count = z.number().int().nonnegative();
const Format = z.enum(BUDGETS_FORMATS);
const Real400 = Real400AccuracyFileSchema.shape;
const Run = Real400.publishedRuns.element.pick({ runId: true, runOn: true, publishedPath: true });
const Score = z.strictObject({
  correct: Count.max(180),
  inputTokens: Count.positive(),
  outputTokens: Count,
  totalCost: z.number().positive(),
});
const Paired = Real400.models.element.shape.paired.element.extend({ total: z.literal(180) });
const TokenCounts = z.record(Format, Count.positive());

export const BudgetsAccuracyFileSchema = z.strictObject({
  suite: z.literal('budgets'),
  tersetFormat: z.literal('1.5'),
  questions: z.literal(180),
  perCallMaxOutputTokens: z.literal(8192),
  publishedRuns: z.strictObject({ withRules: Run, withoutRules: Run }),
  datasets: z.array(z.strictObject({
    name: z.string().min(1),
    questions: z.literal(30),
    offlineTokens: TokenCounts,
  })).length(6),
  offlineTokenizer: z.literal('o200k_base'),
  offlineTokenTotals: TokenCounts,
  models: z.array(z.strictObject({
    id: z.enum(REAL_ACCURACY_MODELS),
    scores: z.record(Format, Score),
    datasetScores: z.array(z.strictObject({
      dataset: z.string().min(1),
      correct: z.record(Format, Count.max(30)),
    })).length(6),
    /** Terset with rules against compact JSON and TOON, on the same questions. */
    paired: z.array(Paired).length(2),
  })).length(REAL_ACCURACY_MODELS.length),
});

export type BudgetsAccuracyFile = z.infer<typeof BudgetsAccuracyFileSchema>;
