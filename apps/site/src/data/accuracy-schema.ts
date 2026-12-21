// The shape of accuracy-results.json: answer accuracy, tokens and cost per model
// and format, from the one published run of each model. Strict, so a stray or missing
// field fails loudly. `pnpm accuracy` writes the file from the published runs.
import { z } from 'zod';
import { ACCURACY_FORMATS, ACCURACY_KINDS } from './accuracy-ids.ts';

export { ACCURACY_FORMATS, ACCURACY_KINDS };

const Count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const Share = z.number().min(0).max(1);
const Usd = z.number().nonnegative();

export const AccuracyFormatSchema = z.enum(ACCURACY_FORMATS);

const TersetFormatSchema = z.enum(['1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7']);

export const ReasoningEffortSchema = z.enum(['low', 'medium', 'high']);

/** One format on one model, from that model's run. */
export const AccuracyRowSchema = z.strictObject({
  format: AccuracyFormatSchema,
  correct: Count,
  lastLineCorrect: Count.optional(),
  total: Count.min(1),
  /** Wilson 95% interval of correct / total. */
  low: Share,
  high: Share,
  inputTokens: Count,
  outputTokens: Count,
  /** US dollars at API list price: input and output tokens times list price. */
  totalCost: Usd,
}).refine(
  (row) => row.correct <= row.total
    && row.low <= row.correct / row.total
    && row.correct / row.total <= row.high
    && (row.lastLineCorrect === undefined || (row.correct <= row.lastLineCorrect && row.lastLineCorrect <= row.total)),
  'Inconsistent score',
);

/** Terset versus compact JSON on matching questions: discordant and concordant counts, and exact two-sided McNemar p. */
const PairedSchema = z.strictObject({ tersetOnlyWins: Count, compactOnlyWins: Count, bothRight: Count, bothWrong: Count, pValue: Share });

/** True when the pairs add up to the question count and to each side's correct answers. */
function pairsAgree(paired: z.infer<typeof PairedSchema>, total: number, tersetCorrect: number, compactCorrect: number): boolean {
  const { tersetOnlyWins, compactOnlyWins, bothRight, bothWrong } = paired;
  return tersetOnlyWins + compactOnlyWins + bothRight + bothWrong === total
    && bothRight + tersetOnlyWins === tersetCorrect
    && bothRight + compactOnlyWins === compactCorrect;
}

export const AccuracyModelSchema = z.strictObject({
  /** The model id the requests named. */
  id: z.string().min(1),
  /** The model as the vendor names it. */
  name: z.string().min(1),
  /** How the run collected answers: direct HTTP API or a subscription CLI. */
  via: z.enum(['http', 'codex', 'agy', 'claude']),
  /** Reasoning effort recorded by the runner, when the transport specifies one. */
  reasoningEffort: ReasoningEffortSchema.optional(),
  /**
   * How input tokens were counted: as the model API reported them, or as exact
   * o200k_base counts of the submitted prompt (subscription CLI runs).
   */
  inputTokensFrom: z.enum(['model-report', 'o200k_base']),
  inputPerMillion: Usd,
  outputPerMillion: Usd,
  priceSource: z.url({ protocol: /^https$/u }),
  priceReadOn: z.iso.date(),
  /** One row per format, Terset first. */
  rows: z.array(AccuracyRowSchema).length(ACCURACY_FORMATS.length),
  /** Terset versus compact JSON on matching questions, with exact two-sided McNemar p. */
  paired: PairedSchema,
  /** The same pairs under final-line scoring, present when every row has a final-line score. */
  pairedLastLine: PairedSchema.optional(),
}).refine((model) => model.inputTokensFrom === 'o200k_base' || (model.inputPerMillion > 0 && model.outputPerMillion > 0), 'HTTP prices must be positive')
  .refine((model) => (model.via === 'http') === (model.inputTokensFrom === 'model-report'), 'via must agree with inputTokensFrom')
  .refine((model) => model.rows.every((row, index) => row.format === ACCURACY_FORMATS[index]), 'Rows must be in format order, Terset first')
  .refine((model) => {
    const terset = model.rows.find((row) => row.format === 'terset');
    const compact = model.rows.find((row) => row.format === 'json-compact');
    if (!terset || !compact) return false;
    return pairsAgree(model.paired, terset.total, terset.correct, compact.correct);
  }, 'Paired counts must agree with terset and json-compact rows')
  .refine((model) => {
    const terset = model.rows.find((row) => row.format === 'terset');
    const compact = model.rows.find((row) => row.format === 'json-compact');
    if (!terset || !compact) return false;
    if (terset.lastLineCorrect === undefined || compact.lastLineCorrect === undefined) return model.pairedLastLine === undefined;
    return model.pairedLastLine !== undefined && pairsAgree(model.pairedLastLine, terset.total, terset.lastLineCorrect, compact.lastLineCorrect);
  }, 'Final-line paired counts must agree with terset and json-compact final-line scores');

export const AccuracyKindIdSchema = z.enum(ACCURACY_KINDS);

/** Input tokens one model reported for one kind of data, summed per format over its rows. */
export const AccuracyKindModelSchema = z.strictObject({
  id: z.string().min(1),
  /** Correct answers with Terset minus those with compact JSON. */
  correctDelta: z.number().int(),
  inputTokens: z.strictObject({ terset: Count.min(1), 'json-compact': Count.min(1), 'json-pretty': Count.min(1), toon: Count.min(1) }),
});

export const AccuracyKindSchema = z.strictObject({
  kind: AccuracyKindIdSchema,
  /** The run's dataset names in this kind. */
  datasets: z.array(z.string().min(1)).min(1),
  questions: Count.min(1),
  models: z.array(AccuracyKindModelSchema).min(1),
});

export const AccuracyFileSchema = z.strictObject({
  /** The one published run of each model, in model order. */
  publishedRuns: z.array(z.strictObject({
    runId: z.string().min(1),
    runOn: z.iso.date(),
    publishedPath: z.string().regex(/^bench\/published\/[\w./-]+$/u),
    /** The model the run holds. */
    model: z.string().min(1),
    /** Failed or interrupted attempts, each retried in the same run. */
    failedRequests: Count,
  })).min(1),
  /** Earlier runs of the same questions with an earlier format. The site links them and shows no table for them. */
  earlierRuns: z.array(z.strictObject({
    runId: z.string().min(1),
    runOn: z.iso.date(),
    publishedPath: z.string().regex(/^bench\/published\/[\w./-]+$/u),
    /** The model as the vendor names it. */
    modelName: z.string().min(1),
    tersetFormat: TersetFormatSchema,
  })),
  /** Archived runs of the current format superseded by a different reasoning effort. Linked in the method note. */
  earlierEffortRuns: z.array(z.strictObject({
    runId: z.string().min(1),
    runOn: z.iso.date(),
    publishedPath: z.string().regex(/^bench\/published\/[\w./-]+$/u),
    modelName: z.string().min(1),
    tersetFormat: TersetFormatSchema,
    reasoningEffort: ReasoningEffortSchema,
  })).optional(),
  /** The Terset format every published run encoded with. */
  tersetFormat: TersetFormatSchema,
  upstreamSha: z.string().regex(/^[0-9a-f]{40}$/u),
  questions: Count.min(1),
  datasets: Count.min(1),
  calls: Count.min(1),
  failedCalls: Count,
  models: z.array(AccuracyModelSchema).min(1),
  /** One entry per kind of data, in ACCURACY_KINDS order. */
  kinds: z.array(AccuracyKindSchema).length(ACCURACY_KINDS.length),
}).refine((file) => file.kinds.every((item, index) => item.kind === ACCURACY_KINDS[index]), 'Kinds must be in ACCURACY_KINDS order')
  .refine((file) => file.kinds.every((item) => item.models.map((model) => model.id).join(',') === file.models.map((model) => model.id).join(',')), 'Every kind must list the same models in the same order')
  .refine((file) => file.kinds.reduce((sum, item) => sum + item.questions, 0) === file.questions, 'The kinds must add up to every question')
  .refine((file) => file.publishedRuns.map((run) => run.model).join(',') === file.models.map((model) => model.id).join(','), 'Each model must have exactly one published run, in model order')
  .refine((file) => {
    const ids = [...file.publishedRuns, ...file.earlierRuns, ...(file.earlierEffortRuns ?? [])].map((run) => run.runId);
    return new Set(ids).size === ids.length;
  }, 'Every runId across published, earlier and archived effort runs must be unique')
  .refine((file) => (file.earlierEffortRuns ?? []).every((run) => {
    const model = file.models.find((item) => item.name === run.modelName);
    return run.tersetFormat === file.tersetFormat && model !== undefined && model.reasoningEffort !== undefined && model.reasoningEffort !== run.reasoningEffort;
  }), 'Archived effort runs must match the current format and a published model with a different recorded reasoningEffort');

export type AccuracyKindId = z.infer<typeof AccuracyKindIdSchema>;
export type AccuracyKind = z.infer<typeof AccuracyKindSchema>;
export type AccuracyFormat = z.infer<typeof AccuracyFormatSchema>;
export type AccuracyRow = z.infer<typeof AccuracyRowSchema>;
export type AccuracyModel = z.infer<typeof AccuracyModelSchema>;
export type AccuracyFile = z.infer<typeof AccuracyFileSchema>;
