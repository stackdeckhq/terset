// Recompute the mixed-rows comparison from the saved 1.2 and 1.3 answer rows.
// Each model has two runs: compact JSON, TOON and Terset 1.2 in one, Terset 1.3 in the other.
// They answer the same frozen questions, so the formats pair by question id.
import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { z } from 'zod';
import { loadSuite } from '../../../bench/src/data.ts';
import type { Suite } from '../../../bench/src/data.ts';
import { pairedComparisons, summarize } from '../../../bench/src/report.ts';
import { modelSchema, resultSchema, rowSchema } from '../../../bench/src/schema.ts';
import { score } from '../../../bench/src/scoring.ts';
import { MixedRowsAccuracyFileSchema } from '../src/data/mixed-rows-accuracy-schema.ts';
import { REAL_ACCURACY_FORMATS, REAL_ACCURACY_MODELS } from '../src/data/real-accuracy-schema.ts';
import { RunFile, equalField, validateRun } from './accuracy-runs.ts';

type ModelId = (typeof REAL_ACCURACY_MODELS)[number];
type RunFormat = (typeof REAL_ACCURACY_FORMATS)[number];
type TersetFormat = '1.2' | '1.3';

const REPO = new URL('../../../', import.meta.url);
const PUBLISHED = 'bench/published/2026-11-29';
const DATASET = 'deploy-log';
const OUTPUT_CAP = 8192;
export const MIXED_ROWS_ACCURACY_OUTPUT = new URL('../src/data/mixed-rows-accuracy-results.json', import.meta.url);

interface MixedRowsSource {
  readonly path: string;
  readonly model: ModelId;
  readonly tersetFormat: TersetFormat;
  /** The formats the run holds. */
  readonly formats: readonly RunFormat[];
}

/** Per model, the 1.2 run with every format, then the 1.3 run with Terset only. */
export const MIXED_ROWS_PUBLISHED_RUNS: readonly MixedRowsSource[] = [
  { path: `${PUBLISHED}/mixed-rows-opus-2026-11-29.json`, model: REAL_ACCURACY_MODELS[0], tersetFormat: '1.2', formats: REAL_ACCURACY_FORMATS },
  { path: `${PUBLISHED}/mixed-rows-13-opus-2026-11-29.json`, model: REAL_ACCURACY_MODELS[0], tersetFormat: '1.3', formats: ['terset'] },
  { path: `${PUBLISHED}/mixed-rows-sol-2026-11-29.json`, model: REAL_ACCURACY_MODELS[1], tersetFormat: '1.2', formats: REAL_ACCURACY_FORMATS },
  { path: `${PUBLISHED}/mixed-rows-13-sol-2026-11-29.json`, model: REAL_ACCURACY_MODELS[1], tersetFormat: '1.3', formats: ['terset'] },
];

const MixedRowsRunFile = resultSchema.extend({
  mode: z.literal('http'),
  status: z.literal('complete'),
  models: z.array(modelSchema).length(1),
  rows: z.array(rowSchema.extend({
    reservedInputTokens: RunFile.shape.rows.element.shape.reservedInputTokens,
    format: z.enum(REAL_ACCURACY_FORMATS),
    dataset: z.literal(DATASET),
  })),
  dataHashes: RunFile.shape.dataHashes,
  generatorSource: z.string(),
  generatorSha256: z.string(),
  seed: z.number().int(),
  referenceDate: z.string(),
  tokenizer: z.string(),
  summary: RunFile.shape.summary,
});

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/**
 * Reads one published run and checks it against the frozen suite: its inputs, its Terset format,
 * one answer per question and format, every score re-done, and its summary recomputed from the rows.
 * `raw` replaces the file's contents, so a test can pass a changed copy.
 */
export function readMixedRowsRun(source: MixedRowsSource, suite: Suite, raw?: unknown) {
  const run = MixedRowsRunFile.parse(raw ?? JSON.parse(readFileSync(new URL(source.path, REPO), 'utf8')));
  const [settings] = run.models;
  if (run.runId !== basename(source.path, '.json')) throw new Error(`${source.path} holds run ${run.runId}`);
  if (settings?.id !== source.model) throw new Error(`${run.runId}: expected only ${source.model}`);
  validateRun(run, REAL_ACCURACY_MODELS);
  equalField(run.suite, suite.name, `${run.runId} suite`);
  equalField(run.tersetFormat, source.tersetFormat, `${run.runId} Terset format`);
  equalField(run.failures.length, 0, `${run.runId} failed calls`);
  equalField(run.budgets.perCallMaxOutputTokens, OUTPUT_CAP, `${run.runId} output cap`);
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
    if (question?.dataset !== row.dataset || question.groundTruth !== row.expected || !source.formats.includes(row.format)) {
      throw new Error(`${run.runId} ${row.format} ${row.questionId}: row differs from the frozen question`);
    }
    const key = `${row.format}:${row.questionId}`;
    if (seen.has(key)) throw new Error(`${run.runId} ${key}: question was answered twice`);
    seen.add(key);
    if (row.correct !== score(row.text, question)) throw new Error(`${run.runId} ${key}: score differs from the run`);
  }
  if (seen.size !== suite.questions.length * source.formats.length) {
    throw new Error(`${run.runId}: expected one row per format and frozen question`);
  }

  const { price } = settings;
  const scores = new Map(source.formats.map((format) => {
    const { correct, total, inputTokens, outputTokens } = summarize(run.rows.filter((row) => row.format === format));
    const totalCost = (inputTokens * price.inputPerMillion + outputTokens * price.outputPerMillion) / 1_000_000;
    const summary = run.summary.find((entry) => entry.model === source.model && entry.format === format && entry.dataset === 'ALL');
    if (summary === undefined) throw new Error(`${run.runId} ${format}: missing summary`);
    const m = summary.metrics;
    if (m.correct !== correct || m.total !== total || m.inputTokens !== inputTokens || m.outputTokens !== outputTokens || !close(m.totalCost, totalCost)) {
      throw new Error(`${run.runId} ${format}: the run's summary differs from the figures recomputed from its rows`);
    }
    return [format, { correct, inputTokens, outputTokens, totalCost }] as const;
  }));
  const runLink = { runId: run.runId, runOn: basename(dirname(source.path)), publishedPath: dirname(source.path) };
  return { run, settings, scores, runLink };
}

type MixedRowsRun = ReturnType<typeof readMixedRowsRun>;

function scoreOf(run: MixedRowsRun, format: RunFormat) {
  const found = run.scores.get(format);
  if (found === undefined) throw new Error(`${run.run.runId}: no ${format} score`);
  return found;
}

/** The deploy log's rows, counted by kind: a deploy event has event_id, a shift change shift_id and a note note_id. */
function logCounts(suite: Suite) {
  const [dataset] = suite.datasets;
  if (dataset?.name !== DATASET || suite.datasets.length !== 1) throw new Error(`${suite.name}: expected only ${DATASET}`);
  const rows = z.array(z.record(z.string(), z.unknown())).parse(z.object({ deploys: z.unknown() }).strict().parse(dataset.data).deploys);
  const count = (key: string): number => rows.filter((row) => key in row).length;
  return { logRows: rows.length, deployEvents: count('event_id'), shiftChanges: count('shift_id'), notes: count('note_id') };
}

export function mixedRowsAccuracyText(): string {
  const suite = loadSuite('mixed-rows');
  const runs = MIXED_ROWS_PUBLISHED_RUNS.map((source) => ({ source, read: readMixedRowsRun(source, suite) }));
  const models = REAL_ACCURACY_MODELS.map((id) => {
    const older = runs.find(({ source }) => source.model === id && source.tersetFormat === '1.2')?.read;
    const newer = runs.find(({ source }) => source.model === id && source.tersetFormat === '1.3')?.read;
    if (older === undefined || newer === undefined) throw new Error(`${id}: expected a 1.2 run and a 1.3 run`);
    equalField(newer.run.models, older.run.models, `${newer.run.runId} model settings`);
    equalField(newer.run.encoders, older.run.encoders, `${newer.run.runId} encoder versions`);
    equalField(newer.run.inputReservation, older.run.inputReservation, `${newer.run.runId} input reservation`);
    equalField(newer.run.tokenizer, older.run.tokenizer, `${newer.run.runId} tokenizer`);

    // Terset 1.3 is the anchor of each paired comparison, so its rows carry the 'terset' format.
    const rows = [
      ...newer.run.rows,
      ...older.run.rows.map((row) => ({ ...row, format: row.format === 'terset' ? 'terset-1.2' as const : row.format })),
    ];
    const paired = pairedComparisons(rows, [id], ['json-compact', 'toon', 'terset-1.2', 'terset'])
      .map(({ comparisonFormat, total, tersetOnly, otherOnly, gap, interval95, pValue }) => {
        if (gap === null || interval95 === null) throw new Error(`${newer.run.runId}: no paired questions`);
        return {
          comparisonFormat, total, tersetOnly, otherOnly, pValue,
          gapPoints: gap * 100,
          interval95Points: { lower: interval95.lower * 100, upper: interval95.upper * 100 },
        };
      });
    const { inputPerMillion, outputPerMillion } = newer.settings.price;
    return {
      id,
      price: { inputPerMillion, outputPerMillion },
      runs: { '1.2': older.runLink, '1.3': newer.runLink },
      scores: {
        'json-compact': scoreOf(older, 'json-compact'),
        toon: scoreOf(older, 'toon'),
        'terset-1.2': scoreOf(older, 'terset'),
        'terset-1.3': scoreOf(newer, 'terset'),
      },
      paired,
    };
  });
  const answerTypes = suite.questions.map((question) => question.answerType);
  const data = MixedRowsAccuracyFileSchema.parse({
    suite: suite.name,
    dataset: DATASET,
    questions: suite.questions.length,
    countQuestions: answerTypes.filter((type) => type === 'integer').length,
    listQuestions: answerTypes.filter((type) => type === 'csv-list-ordered').length,
    ...logCounts(suite),
    perCallMaxOutputTokens: OUTPUT_CAP,
    models,
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}
