import { z } from 'zod';
import { Real400AccuracyFileSchema } from './real-400-accuracy-schema.ts';

/** The Terset formats the weather file was run again with, after the 400-question runs. */
export const WEATHER_RERUN_FORMATS = ['1.2', '1.5'] as const;

const Real400 = Real400AccuracyFileSchema.shape;
const Run = Real400.publishedRuns.element.pick({ runId: true, runOn: true, publishedPath: true });
const Count = z.number().int().nonnegative();
const Score = z.strictObject({ correct: Count.max(200), inputTokens: Count.positive() });
const Paired = Real400.models.element.shape.paired.element.extend({
  comparisonFormat: z.enum(['json-compact', 'toon', 'terset-1.1']),
  total: z.literal(200),
  inputTokensFewerPct: z.number(),
});

/**
 * One weather rerun beside the 400-question runs. `terset` is the rerun, in `tersetFormat`.
 * Compact JSON, TOON and Terset 1.1 come from the 400-question runs on the same weather questions.
 */
export const WeatherAccuracyFileSchema = z.strictObject({
  dataset: z.literal('nws-gridpoint'),
  questions: z.literal(200),
  perCallMaxOutputTokens: z.literal(8192),
  tersetFormat: z.enum(WEATHER_RERUN_FORMATS),
  models: z.array(z.strictObject({
    id: Real400.models.element.shape.id,
    /** The 400-question run with Terset 1.1, and the weather-only rerun. */
    runs: z.strictObject({ full: Run, weather: Run }),
    scores: z.strictObject({
      'json-compact': Score,
      toon: Score,
      'terset-1.1': Score,
      terset: Score,
    }),
    paired: z.array(Paired).length(3),
    wrongAnswers: z.array(Real400.wrongAnswers.element.extend({
      format: z.literal('terset'),
      dataset: z.literal('nws-gridpoint'),
    })),
  })).length(2),
});

export type WeatherAccuracyFile = z.infer<typeof WeatherAccuracyFileSchema>;
export type WeatherRerunFormat = WeatherAccuracyFile['tersetFormat'];
