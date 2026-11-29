import { z } from 'zod';
import { REAL_ACCURACY_MODELS } from './real-accuracy-schema.ts';
import { Weather12AccuracyFileSchema } from './weather-12-accuracy-schema.ts';

const Weather12 = Weather12AccuracyFileSchema.shape.models.element.shape;
const Run = Weather12.runs.shape['1.2'];
const Count = z.number().int().nonnegative();
const Score = z.strictObject({
  correct: Count.max(200),
  inputTokens: Count.positive(),
  outputTokens: Count,
  totalCost: z.number().positive(),
});
const Paired = Weather12.paired.element.omit({ inputTokensFewerPct: true }).extend({
  comparisonFormat: z.enum(['json-compact', 'toon', 'terset-1.2']),
});
const Paired15 = Paired.extend({ comparisonFormat: z.enum(['json-compact', 'toon', 'terset-1.2', 'terset-1.3']) });

export const MixedRowsAccuracyFileSchema = z.strictObject({
  suite: z.literal('mixed-rows'),
  dataset: z.literal('deploy-log'),
  questions: z.literal(200),
  /** Questions answered with a number, and questions answered with an ordered list of event ids. */
  countQuestions: Count.positive(),
  listQuestions: Count.positive(),
  logRows: Count.positive(),
  deployEvents: Count.positive(),
  shiftChanges: Count.positive(),
  notes: Count.positive(),
  perCallMaxOutputTokens: z.literal(8192),
  models: z.array(z.strictObject({
    id: z.enum(REAL_ACCURACY_MODELS),
    price: z.strictObject({ inputPerMillion: z.number().positive(), outputPerMillion: z.number().positive() }),
    runs: z.strictObject({ '1.2': Run, '1.3': Run, '1.5': Run }),
    scores: z.strictObject({
      'json-compact': Score,
      toon: Score,
      'terset-1.2': Score,
      'terset-1.3': Score,
      'terset-1.5': Score,
    }),
    /** Terset 1.3 against each other format, on the same questions. */
    paired: z.array(Paired).length(3),
    /** Terset 1.5 against each other format, on the same questions. */
    paired15: z.array(Paired15).length(4),
  })).length(REAL_ACCURACY_MODELS.length),
}).refine((file) => file.countQuestions + file.listQuestions === file.questions, 'Counts and lists must add up to every question')
  .refine((file) => file.deployEvents + file.shiftChanges + file.notes === file.logRows, 'Every log row must be a deploy event, a shift change or a note');

export type MixedRowsAccuracyFile = z.infer<typeof MixedRowsAccuracyFileSchema>;
