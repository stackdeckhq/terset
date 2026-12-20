// Schema for the flat-table CSV and Markdown baseline comparison on eligible datasets.
// Kept separate from accuracy-schema.ts so the 4-format all-datasets contract stays untouched.
import { z } from 'zod';
import { FORMAT_VERSIONS } from './versions.ts';

export const FLAT_BASELINE_FORMATS = ['terset', 'csv', 'toon', 'markdown-table', 'json-compact', 'json-pretty'] as const;
export type FlatBaselineFormat = (typeof FLAT_BASELINE_FORMATS)[number];

const FormatVersionSchema = z.enum(FORMAT_VERSIONS);
const FormatSchema = z.enum(FLAT_BASELINE_FORMATS);
const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);

const FlatBaselineRowSchema = z
  .strictObject({
    format: FormatSchema,
    correct: z.number().int().nonnegative(),
    total: z.number().int().positive(),
    low: z.number().min(0).max(1),
    high: z.number().min(0).max(1),
    inputTokens: z.number().int().positive(),
    outputTokens: z.number().int().positive(),
  })
  .refine((row) => row.correct <= row.total, 'correct cannot exceed total')
  .refine((row) => row.low <= row.high, 'interval bounds out of order');

const FlatBaselinePairedSchema = z.strictObject({
  comparisonFormat: z.enum(['csv', 'markdown-table']),
  tersetOnlyWins: z.number().int().nonnegative(),
  otherOnlyWins: z.number().int().nonnegative(),
  bothRight: z.number().int().nonnegative(),
  bothWrong: z.number().int().nonnegative(),
  pValue: z.number().min(0).max(1),
});

const FlatBaselineRunSchema = z.strictObject({
  runId: z.string().min(1),
  runOn: DateSchema,
  publishedPath: z.string().regex(/^bench\/published\/\d{4}-\d{2}-\d{2}$/u),
  failedRequests: z.number().int().nonnegative(),
});

export const FlatBaselinesFileSchema = z
  .strictObject({
    tersetFormat: FormatVersionSchema,
    upstreamSha: z.string().regex(/^[0-9a-f]{40}$/u),
    model: z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      via: z.enum(['http', 'codex', 'agy', 'claude']),
      reasoningEffort: z.string().min(1),
    }),
    datasets: z.tuple([z.literal('tabular'), z.literal('analytics'), z.literal('github')]),
    questions: z.number().int().positive(),
    publishedRuns: z.array(FlatBaselineRunSchema).length(2),
    rows: z.array(FlatBaselineRowSchema).length(FLAT_BASELINE_FORMATS.length),
    paired: z.array(FlatBaselinePairedSchema).length(2),
  })
  .refine((file) => file.rows.map((row) => row.format).join(',') === FLAT_BASELINE_FORMATS.join(','), 'rows must appear in FLAT_BASELINE_FORMATS order')
  .refine((file) => file.paired.map((pair) => pair.comparisonFormat).join(',') === 'csv,markdown-table', 'paired must cover csv and markdown-table once each')
  .refine((file) => file.rows.every((row) => row.total === file.questions), 'every row total must equal questions')
  .refine((file) => {
    const terset = file.rows.find((row) => row.format === 'terset');
    if (!terset) return false;
    return file.paired.every((pair) => {
      const other = file.rows.find((row) => row.format === pair.comparisonFormat);
      if (!other) return false;
      return pair.tersetOnlyWins + pair.otherOnlyWins + pair.bothRight + pair.bothWrong === file.questions
        && pair.bothRight + pair.tersetOnlyWins === terset.correct
        && pair.bothRight + pair.otherOnlyWins === other.correct;
    });
  }, 'paired counts must agree with format rows');

export type FlatBaselineRow = z.infer<typeof FlatBaselineRowSchema>;
export type FlatBaselinePaired = z.infer<typeof FlatBaselinePairedSchema>;
export type FlatBaselinesFile = z.infer<typeof FlatBaselinesFileSchema>;
