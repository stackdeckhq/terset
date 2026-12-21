// Validation and raw-row scoring shared by the publication scripts.
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { scoreLastLine } from '../../../bench/src/audit-last-line.ts';
import type { Suite } from '../../../bench/src/data.ts';
import { pairedComparisons } from '../../../bench/src/report.ts';
import { modelSchema, resultSchema, rowSchema } from '../../../bench/src/schema.ts';
import type { Question, Row, TersetFormat, TersetRules } from '../../../bench/src/schema.ts';
import { score } from '../../../bench/src/scoring.ts';
import { ACCURACY_FORMATS } from '../src/data/accuracy-schema.ts';
import type { AccuracyFormat } from '../src/data/accuracy-schema.ts';

const Count = z.number().int().nonnegative();
const RunRow = z.object({ model: z.string(), format: z.enum(ACCURACY_FORMATS), dataset: z.string(), questionId: z.string(), text: z.string().optional(), correct: z.boolean(), inputTokens: Count, outputTokens: Count, reservedInputTokens: Count, toolInvocations: z.literal(0).optional() });
const RunModel = z.object({
  id: z.string(),
  api: z.string(),
  temperature: z.string(),
  outputTokenParameter: z.string(),
  price: z.object({ inputPerMillion: z.number().nonnegative(), outputPerMillion: z.number().nonnegative(), sourceUrl: z.string(), dateRead: z.iso.date() }),
});
const RunSummary = z.object({
  model: z.string(),
  format: z.enum(ACCURACY_FORMATS),
  dataset: z.string(),
  metrics: z.object({ correct: Count, total: Count, inputTokens: Count, outputTokens: Count, totalCost: z.number(), wilson95: z.object({ lower: z.number(), upper: z.number() }).nullable() }),
});
/** A failed or interrupted attempt retained when the run resumes. */
const RunFailure = z.object({ model: z.string(), format: z.enum(ACCURACY_FORMATS), dataset: z.string(), questionId: z.string(), status: z.enum(['reserved', 'failed']) });
export const RunFile = z.object({
  runId: z.string(),
  fingerprint: z.string().min(1),
  /** Subscription CLIs use no tools and count prompt tokens with o200k_base. */
  mode: z.enum(['http', 'codex', 'agy', 'claude']),
  collection: z.object({ reasoningEffort: z.string().min(1) }).optional(),
  status: z.literal('complete'),
  plannedCalls: Count,
  rows: z.array(RunRow),
  failures: z.array(RunFailure),
  inputReservation: z.object({ margin: z.number(), allowance: Count }),
  models: z.array(RunModel).min(1),
  upstreamSha: z.string(),
  dataHashes: z.record(z.string(), z.string()),
  tokenizer: z.string(),
  budgets: z.object({ perCallMaxOutputTokens: Count }),
  summary: z.array(RunSummary),
});
export type RunFile = z.infer<typeof RunFile>;
export type RunRow = z.infer<typeof RunRow>;

/** Wilson score interval at 95%, the same formula the benchmark harness uses. `total` is the question count. */
export function wilson95(correct: number, total: number): { readonly low: number; readonly high: number } {
  if (!Number.isFinite(correct) || !Number.isInteger(total) || total <= 0 || correct < 0 || correct > total) throw new Error(`Invalid score ${String(correct)} of ${String(total)}`);
  const z = 1.959963984540054;
  const p = correct / total;
  const denominator = 1 + (z * z) / total;
  const center = (p + (z * z) / (2 * total)) / denominator;
  const margin = (z / denominator) * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  // At 0 or 100% the exact bound is 0 or 1; floating point can land a hair inside it.
  return {
    low: correct === 0 ? 0 : Math.max(0, center - margin),
    high: correct === total ? 1 : Math.min(1, center + margin),
  };
}

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/** One run of one format on one model, recomputed from its rows and checked against its summary. */
export interface RunScore {
  readonly format: AccuracyFormat;
  readonly correct: number;
  readonly lastLineCorrect?: number;
  readonly total: number;
  readonly low: number;
  readonly high: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly totalCost: number;
}

/** The score of each format for this model, overall or on one dataset. */
export function runScores(
  run: Pick<RunFile, 'rows' | 'summary'>,
  model: RunFile['models'][number],
  formats: readonly AccuracyFormat[],
  dataset = 'ALL',
  questionsById?: ReadonlyMap<string, Question>,
): RunScore[] {
  const mine = run.rows.filter((row) => row.model === model.id && (dataset === 'ALL' || row.dataset === dataset));
  return formats.map((format: AccuracyFormat): RunScore => {
    const rows = mine.filter((row) => row.format === format);
    if (new Set(rows.map((row) => row.questionId)).size !== rows.length) throw new Error(`${model.id} ${format}: a question was answered twice`);
    const correct = rows.filter((row) => row.correct).length;
    let lastLineCorrect: number | undefined;
    if (questionsById !== undefined && rows.every((row) => row.text !== undefined)) {
      lastLineCorrect = rows.filter((row) => {
        const question = questionsById.get(row.questionId);
        if (question === undefined) throw new Error(`${model.id} ${format}: unknown question ${row.questionId}`);
        return scoreLastLine({ correct: row.correct, text: row.text ?? '' }, question);
      }).length;
    }
    const inputTokens = rows.reduce((sum, row) => sum + row.inputTokens, 0);
    const outputTokens = rows.reduce((sum, row) => sum + row.outputTokens, 0);
    const totalCost = (inputTokens * model.price.inputPerMillion + outputTokens * model.price.outputPerMillion) / 1_000_000;
    const { low, high } = wilson95(correct, rows.length);
    const summary = run.summary.find((entry) => entry.model === model.id && entry.format === format && entry.dataset === dataset);
    if (summary === undefined) throw new Error(`${model.id} ${format}: the run has no ${dataset === 'ALL' ? 'overall' : dataset} summary row`);
    const m = summary.metrics;
    const agrees = m.correct === correct && m.total === rows.length && m.inputTokens === inputTokens && m.outputTokens === outputTokens && close(m.totalCost, totalCost) && m.wilson95 !== null && close(m.wilson95.lower, low) && close(m.wilson95.upper, high);
    if (!agrees) throw new Error(`${model.id} ${format}: the run's summary differs from the figures recomputed from its rows`);
    return { format, correct, ...(lastLineCorrect === undefined ? {} : { lastLineCorrect }), total: rows.length, low, high, inputTokens, outputTokens, totalCost };
  });
}

/** Exact two-sided McNemar test on the same questions, using the harness binomial sum. */
export function pairedCompact(rows: readonly RunRow[], model: string) {
  const [pair] = pairedComparisons(rows, [model], ['terset', 'json-compact']);
  const terset = rows.filter((row) => row.model === model && row.format === 'terset');
  if (!pair || pair.total !== terset.length) throw new Error(`${model}: incomplete compact JSON pairs`);
  const { tersetOnly: tersetOnlyWins, otherOnly: compactOnlyWins, total, pValue } = pair;
  const bothRight = terset.filter((row) => row.correct).length - tersetOnlyWins;
  const bothWrong = total - bothRight - tersetOnlyWins - compactOnlyWins;
  return { tersetOnlyWins, compactOnlyWins, bothRight, bothWrong, pValue: Number(pValue.toPrecision(12)) };
}

/** The rows rescored under final-line scoring, so the paired test can run on them unchanged. */
export function lastLineRows(rows: readonly RunRow[], questionsById: ReadonlyMap<string, Question>): RunRow[] {
  return rows.map((row) => {
    const question = questionsById.get(row.questionId);
    if (question === undefined) throw new Error(`${row.model} ${row.format}: unknown question ${row.questionId}`);
    if (row.text === undefined) throw new Error(`${row.model} ${row.format}: missing answer text for ${row.questionId}`);
    return { ...row, correct: scoreLastLine({ correct: row.correct, text: row.text }, question) };
  });
}

export function questionSet(rows: RunFile['rows']): string {
  return JSON.stringify(rows.map((row) => [row.dataset, row.questionId]).sort());
}

export function equalField(a: unknown, b: unknown, field: string): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`Published runs differ in ${field}`);
}

/** Every planned call answered, including retries for retained attempts. */
export function validateRun(
  run: Pick<RunFile, 'runId' | 'mode' | 'rows' | 'plannedCalls' | 'models'> & {
    failures: Pick<Row, 'model' | 'format' | 'dataset' | 'questionId'>[];
  },
  allowedModels: readonly string[],
): void {
  if (run.rows.length !== run.plannedCalls) throw new Error(`The run recorded ${String(run.rows.length)} of ${String(run.plannedCalls)} planned calls`);
  if (new Set(run.models.map((model) => model.id)).size !== run.models.length) throw new Error('Duplicate model id');
  if (run.rows.some((row) => !run.models.some((model) => model.id === row.model))) throw new Error('Unknown row model');
  if (run.models.some((model) => !allowedModels.includes(model.id))) throw new Error(`${run.runId}: no display name for a model in the run`);
  if (run.mode === 'http' && run.models.some(({ price }) => price.inputPerMillion <= 0 || price.outputPerMillion <= 0)) {
    throw new Error(`${run.runId}: HTTP prices must be positive`);
  }
  checkSubscriptionTools(run);
  for (const failure of run.failures) {
    const answered = run.rows.some((row) => row.model === failure.model && row.format === failure.format && row.dataset === failure.dataset && row.questionId === failure.questionId);
    if (!answered) throw new Error(`${run.runId}: a failed request was never answered (${failure.model} ${failure.format} ${failure.dataset} ${failure.questionId})`);
  }
}

function checkSubscriptionTools(run: Pick<RunFile, 'runId' | 'mode' | 'rows'>): void {
  if (run.mode !== 'http' && run.rows.some((row) => row.toolInvocations !== 0)) {
    throw new Error(`${run.runId}: every ${run.mode} answer must record zero tool invocations`);
  }
}

const FrozenRunFile = resultSchema.extend({
  mode: RunFile.shape.mode,
  status: z.literal('complete'),
  models: z.array(modelSchema).min(1),
  rows: z.array(rowSchema.extend({ format: RunRow.shape.format, reservedInputTokens: Count })),
  dataHashes: RunFile.shape.dataHashes,
  generatorSource: z.string(),
  generatorSha256: z.string(),
  seed: z.number().int(),
  referenceDate: z.string(),
  tokenizer: z.literal('o200k_base'),
  summary: RunFile.shape.summary,
});

export const FROZEN_RUN_OUTPUT_CAP = 8192;

export interface FrozenRunSource {
  readonly path: string;
  readonly models: readonly string[];
  readonly formats: readonly AccuracyFormat[];
  readonly tersetFormat: TersetFormat;
  readonly tersetRules: TersetRules;
  /** How the run reached the model. Defaults to `http`. */
  readonly mode?: RunFile['mode'];
  /** The per-call output cap. Defaults to FROZEN_RUN_OUTPUT_CAP. */
  readonly outputCap?: number;
}

/** Checks every model, format and question against the frozen suite before using its rows. */
export function readFrozenRun(source: FrozenRunSource, suite: Suite, raw?: unknown) {
  const file = new URL(`../../../${source.path}`, import.meta.url);
  const run = FrozenRunFile.parse(raw ?? JSON.parse(readFileSync(file, 'utf8')));
  if (run.runId !== basename(source.path, '.json')) throw new Error(`${source.path} holds run ${run.runId}`);
  validateRun(run, source.models);
  equalField(run.models.map(({ id }) => id).sort(), [...source.models].sort(), `${run.runId} models`);
  equalField(run.suite, suite.name, `${run.runId} suite`);
  equalField(run.tersetFormat, source.tersetFormat, `${run.runId} Terset format`);
  equalField(run.tersetRules ?? 'on', source.tersetRules, `${run.runId} Terset rules`);
  equalField(run.failures.length, 0, `${run.runId} failed calls`);
  equalField(run.mode, source.mode ?? 'http', `${run.runId} mode`);
  equalField(run.budgets.perCallMaxOutputTokens, source.outputCap ?? FROZEN_RUN_OUTPUT_CAP, `${run.runId} output cap`);
  equalField(run.budgetUsed.calls, run.rows.length, `${run.runId} charged calls`);
  equalField(Object.entries(run.dataHashes).sort(), Object.entries(suite.hashes).sort(), `${run.runId} input hashes`);
  if (!('seed' in suite.source)) throw new Error(`${suite.name}: expected a generated suite`);
  equalField(run.generatorSource, suite.source.generatorSource, `${run.runId} generator source`);
  equalField(run.generatorSha256, suite.source.generatorSha256, `${run.runId} generator hash`);
  equalField(run.seed, suite.source.seed, `${run.runId} seed`);
  equalField(run.referenceDate, suite.source.referenceDate, `${run.runId} reference date`);

  const byId = new Map(suite.questions.map((question) => [question.id, question]));
  const seen = new Set<string>();
  for (const row of run.rows) {
    const question = byId.get(row.questionId);
    const key = `${row.model} ${row.format} ${row.questionId}`;
    if (question?.dataset !== row.dataset || question.groundTruth !== row.expected || !source.formats.includes(row.format)) {
      throw new Error(`${run.runId} ${key}: row differs from the frozen question`);
    }
    if (seen.has(key)) throw new Error(`${run.runId} ${key}: question was answered twice`);
    seen.add(key);
    if (row.correct !== score(row.text, question)) throw new Error(`${run.runId} ${key}: score differs from the run`);
  }
  if (seen.size !== suite.questions.length * source.formats.length * source.models.length) {
    throw new Error(`${run.runId}: expected one row per model, format and frozen question`);
  }

  const publishedPath = dirname(source.path);
  return { run, runLink: { runId: run.runId, runOn: basename(publishedPath), publishedPath } };
}

export function scoreForFormat(scores: readonly RunScore[], format: AccuracyFormat) {
  const found = scores.find((entry) => entry.format === format);
  if (found === undefined) throw new Error(`Missing ${format} score`);
  const { correct, inputTokens, outputTokens, totalCost } = found;
  return { correct, inputTokens, outputTokens, totalCost };
}

/** The shared paired statistics, with accuracy gaps and intervals in percentage points. */
export function pairedPoints<Format extends string>(
  rows: readonly (Pick<Row, 'model' | 'dataset' | 'questionId' | 'correct'> & { format: Format })[],
  model: string,
  formats: readonly Format[],
) {
  return pairedComparisons(rows, [model], formats)
    .map(({ comparisonFormat, total, tersetOnly, otherOnly, gap, interval95, pValue }) => {
      if (gap === null || interval95 === null) throw new Error(`${model}: no paired questions`);
      return {
        comparisonFormat, total, tersetOnly, otherOnly, pValue,
        gapPoints: gap * 100,
        interval95Points: { lower: interval95.lower * 100, upper: interval95.upper * 100 },
      };
    });
}
