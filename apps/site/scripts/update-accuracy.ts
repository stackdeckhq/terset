// Writes src/data/accuracy-results.json and the other accuracy data files from published runs.
// pnpm generate renders the README tables from these files.
//
//   pnpm accuracy
//
// The runs live in bench/published/<run date>/ as the benchmark harness wrote them.
// PUBLISHED_RUNS lists exactly one TOON-suite run per model, holding every format.
// EARLIER_RUNS lists older runs of the same questions with an earlier format; only their links are kept.
// Every number is recomputed here from the raw rows: correct answers, Wilson 95%
// intervals, input tokens and list-price dollars, overall and per kind of data
// for input tokens. Each run's own summary is checked against the recomputed figures,
// and any difference stops the script. Input tokens are as each model reported them on
// an http run, or exact o200k_base counts of the submitted prompt on a subscription run.
// Importing this file writes nothing; only running it does.
// STRESS_PUBLISHED_RUNS feeds a separate file and README block, one run per model.
// The two real suites, the weather comparison and the mixed-rows comparison each write
// their own data file from the published runs. So does the write profile run, where
// models wrote records instead of answering questions.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ACCURACY_FORMATS, ACCURACY_KINDS, AccuracyFileSchema, ReasoningEffortSchema } from '../src/data/accuracy-schema.ts';
import type { AccuracyFile, AccuracyFormat, AccuracyKind, AccuracyKindId, AccuracyModel } from '../src/data/accuracy-schema.ts';
import { HEALTH_ACCURACY_OUTPUT, HEALTH_PUBLISHED_RUNS, healthAccuracyText } from './accuracy-health.ts';
import { FLAT_BASELINES_OUTPUT, flatBaselinesText } from './accuracy-flat-baselines.ts';
import { REAL_ACCURACY_OUTPUT, realAccuracyText } from './accuracy-real.ts';
import { REAL_400_ACCURACY_OUTPUT, real400AccuracyText } from './accuracy-real-400.ts';
import { loadSuite } from '../../../bench/src/data.ts';
import { tersetFormatSchema } from '../../../bench/src/schema.ts';
import { RunFile, equalField, lastLineRows, pairedCompact, questionSet, runScores, validateRun, wilson95 } from './accuracy-runs.ts';
import { WEATHER_RERUN_FORMATS } from '../src/data/weather-accuracy-schema.ts';
import { WEATHER_ACCURACY_OUTPUTS, weatherAccuracyText } from './accuracy-weather.ts';
import { MIXED_ROWS_ACCURACY_OUTPUT, mixedRowsAccuracyText } from './accuracy-mixed-rows.ts';
import { BUDGETS_ACCURACY_OUTPUT, budgetsAccuracyText } from './accuracy-budgets.ts';
import { STRESS_OUTPUT, STRESS_PUBLISHED_RUNS, stressAccuracyText } from './accuracy-stress.ts';
import { WRITE_PROFILE_OUTPUT, writeProfileText } from './write-profile.ts';
import { READ_BACK_OUTPUT, readBackText } from './read-back.ts';

export { wilson95 };

const REPO = fileURLToPath(new URL('../../../', import.meta.url));

/** Every model the published runs hold, in the order the site shows them. */
export const MODELS = ['gpt-6.2-sol', 'gemini-helium', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'gpt-6.1-terra', 'gpt-6-luna'] as const;
export type ModelId = Exclude<keyof typeof MODEL_NAMES, 'gpt-6.1-sol'>;

/** Every model the earlier runs hold. */
export const EARLIER_MODELS = ['claude-opus-5-5', 'gpt-6.2-sol', 'gpt-6.1-sol'] as const;
export type EarlierModelId = (typeof EARLIER_MODELS)[number];

/** The vendor's name for each model. */
const MODEL_NAMES = {
  'gpt-6-luna': 'GPT 6 Luna',
  'gpt-6.1-terra': 'GPT 6.1 Terra',
  'gemini-helium': 'Gemini Helium',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'claude-opus-5-5': 'Claude Opus 5.5',
  'gpt-6.2-sol': 'GPT 6.2 Sol',
  'gpt-6.1-sol': 'GPT 6.1 Sol',
};

/** One published run: one model, every format. */
export interface PublishedSource {
  readonly path: string;
  readonly model: ModelId;
}

/** An earlier run of the same suite, kept as history: one model, every format. */
export interface EarlierSource {
  readonly path: string;
  readonly model: EarlierModelId;
}

/** The one TOON-suite run per model, in MODELS order. */
export const PUBLISHED_RUNS: readonly PublishedSource[] = [
  { path: 'bench/published/2026-12-09/accuracy17-sol-2026-12-09.json', model: 'gpt-6.2-sol' },
  { path: 'bench/published/2026-12-20/accuracy17-helium-2026-12-20.json', model: 'gemini-helium' },
  { path: 'bench/published/2026-12-20/accuracy17-opus-medium-2026-12-20.json', model: 'claude-opus-5-5' },
  { path: 'bench/published/2026-12-20/accuracy17-sonnet-medium-2026-12-20.json', model: 'claude-sonnet-5-5' },
  { path: 'bench/published/2026-12-20/accuracy17-haiku-medium-2026-12-20.json', model: 'claude-haiku-5-5' },
  { path: 'bench/published/2026-12-20/accuracy17-terra-2026-12-20.json', model: 'gpt-6.1-terra' },
  { path: 'bench/published/2026-12-20/accuracy17-luna-2026-12-20.json', model: 'gpt-6-luna' },
];

/** Earlier runs of the same questions with an earlier format. The site links them and shows no table for them. */
export const EARLIER_RUNS: readonly EarlierSource[] = [
  { path: 'bench/published/2026-12-04/accuracy16-opus-2026-12-04.json', model: 'claude-opus-5-5' },
  { path: 'bench/published/2026-12-04/accuracy16-sol-2026-12-04.json', model: 'gpt-6.2-sol' },
  { path: 'bench/published/2026-12-01/accuracy15-opus-2026-12-01.json', model: 'claude-opus-5-5' },
  { path: 'bench/published/2026-12-01/accuracy15-sol-2026-12-01.json', model: 'gpt-6.2-sol' },
  { path: 'bench/published/2026-11-19/accuracy-opus-2026-11-19.json', model: 'claude-opus-5-5' },
  { path: 'bench/published/2026-11-19/accuracy-sol-2026-11-19.json', model: 'gpt-6.1-sol' },
];

/** A run file with the Terset format it encoded with. Every run of this suite records it. */
const AccuracyRunFile = RunFile.extend({ tersetFormat: tersetFormatSchema });
export const OUTPUT = fileURLToPath(new URL('../src/data/accuracy-results.json', import.meta.url));

/** The run's dataset names in each kind of data. Every dataset in the run must appear here exactly once. */
export const KIND_DATASETS: Readonly<Record<AccuracyKindId, readonly string[]>> = {
  tabular: ['tabular'],
  analytics: ['analytics'],
  github: ['github'],
  'event-logs': ['event-logs'],
  nested: ['nested'],
  'nested-group': ['nested-group'],
  keyed: ['keyed'],
  'nested-config': ['nested-config'],
  'structure-control': ['structural-validation-control'],
  'structure-truncated': ['structural-validation-truncated'],
  'structure-extra-rows': ['structural-validation-extra-rows'],
  'structure-width-mismatch': ['structural-validation-width-mismatch'],
  'structure-missing-fields': ['structural-validation-missing-fields'],
};

/** Input tokens per kind of data, model and format, summed over that model's rows of that format. */
function kindRows(runs: readonly { readonly model: ModelId; readonly run: RunFile }[]): AccuracyKind[] {
  const grouped = Object.values(KIND_DATASETS).flat();
  const rowsOf = (model: ModelId, run: RunFile, format: AccuracyFormat): RunFile['rows'] => run.rows.filter((row) => row.model === model && row.format === format);
  for (const { model, run } of runs) {
    for (const format of ACCURACY_FORMATS) {
      const inRun = [...new Set(rowsOf(model, run, format).map((row) => row.dataset))];
      const unknown = inRun.filter((dataset) => !grouped.includes(dataset));
      if (unknown.length > 0) throw new Error(`No kind of data for dataset ${unknown.join(', ')}`);
      const missing = grouped.filter((dataset) => !inRun.includes(dataset));
      if (missing.length > 0) throw new Error(`The ${model} ${format} rows have no dataset ${missing.join(', ')}`);
    }
  }
  const [first] = runs;
  if (first === undefined) throw new Error('No models');
  return ACCURACY_KINDS.map((kind): AccuracyKind => {
    const datasets = KIND_DATASETS[kind];
    const inKind = (rows: RunFile['rows']): RunFile['rows'] => rows.filter((row) => datasets.includes(row.dataset));
    const questions = new Set(inKind(rowsOf(first.model, first.run, 'json-compact')).map((row) => `${row.dataset}/${row.questionId}`)).size;
    return {
      kind,
      datasets: [...datasets],
      questions,
      models: runs.map(({ model, run }) => {
        const tokens = (format: AccuracyFormat): number => {
          const own = inKind(rowsOf(model, run, format));
          if (own.length !== questions) throw new Error(`${model} ${format} ${kind}: ${String(own.length)} answers for ${String(questions)} questions`);
          return own.reduce((sum, row) => sum + row.inputTokens, 0);
        };
        const correct = (format: AccuracyFormat): number => inKind(rowsOf(model, run, format)).filter((row) => row.correct).length;
        return { id: model, correctDelta: correct('terset') - correct('json-compact'), inputTokens: { terset: tokens('terset'), 'json-compact': tokens('json-compact'), 'json-pretty': tokens('json-pretty'), toon: tokens('toon') } };
      }),
    };
  });
}

function modelIn(run: RunFile, model: ModelId): RunFile['models'][number] {
  const found = run.models.find((entry) => entry.id === model);
  if (found === undefined) throw new Error(`${run.runId}: the run has no ${model}`);
  return found;
}

/** One earlier run file and where it is published. */
export interface EarlierRun {
  readonly source: EarlierSource;
  readonly raw: unknown;
}

/** One archived run of the current format superseded by a different reasoning effort. */
export interface EarlierEffortRun {
  readonly source: PublishedSource;
  readonly raw: unknown;
}

/** Archived Format 1.7 runs kept for transparency after re-running Claude at explicit medium effort. */
export const EARLIER_EFFORT_RUNS: readonly PublishedSource[] = [
  { path: 'bench/published/2026-12-20/accuracy17-opus-2026-12-20.json', model: 'claude-opus-5-5' },
  { path: 'bench/published/2026-12-20/accuracy17-sonnet-2026-12-20.json', model: 'claude-sonnet-5-5' },
  { path: 'bench/published/2026-12-20/accuracy17-haiku-2026-12-20.json', model: 'claude-haiku-5-5' },
];

/**
 * Builds the file from one run per model, after checking that the runs are comparable.
 * `sources` lists the runs in the same order as `rawRuns`; tests pass their own list.
 * Each earlier run must hold the same questions with an earlier format. Only its link is kept.
 */
export function buildAccuracy(
  rawRuns: readonly unknown[],
  sources: readonly PublishedSource[] = PUBLISHED_RUNS,
  earlier: readonly EarlierRun[] = [],
  requireLastLine = false,
  earlierEffort: readonly EarlierEffortRun[] = [],
): AccuracyFile {
  if (rawRuns.length !== sources.length) throw new Error('Expected every published run');
  const modelsRequested = sources.map((source) => source.model);
  if (new Set(modelsRequested).size !== sources.length) throw new Error('Duplicate model in model list');
  const runs = rawRuns.map((raw, index) => {
    const source = sources[index];
    if (source === undefined) throw new Error('Missing published source');
    const run = AccuracyRunFile.parse(raw);
    const runId = basename(source.path, '.json');
    if (run.runId !== runId) throw new Error(`${source.path} holds run ${run.runId}, not ${runId}`);
    validateRun(run, [source.model]);
    if (run.models.length !== 1 || run.models[0]?.id !== source.model) {
      throw new Error(`${run.runId}: the run must hold only ${source.model}, and it holds ${run.models.map((model) => model.id).join(', ')}`);
    }
    return { run, source, model: source.model };
  });
  if (new Set(runs.map((item) => item.run.runId)).size !== runs.length) throw new Error('A run is published twice');
  const reference = runs[0];
  if (reference === undefined) throw new Error('No published run');
  const referenceQuestions = questionSet(reference.run.rows.filter((row) => row.format === 'json-compact'));
  // CLI budgets reserve output tokens without enforcing a response limit.
  const httpCap = runs.find(({ run }) => run.mode === 'http')?.run.budgets.perCallMaxOutputTokens;
  for (const { run, model } of runs) {
    equalField(Object.entries(run.dataHashes).sort(), Object.entries(reference.run.dataHashes).sort(), 'data hashes');
    equalField(run.upstreamSha, reference.run.upstreamSha, 'upstream commit');
    equalField(run.tokenizer, reference.run.tokenizer, 'tokenizer');
    if (run.mode === 'http') equalField(run.budgets.perCallMaxOutputTokens, httpCap, 'per-call output cap');
    else if (run.budgets.perCallMaxOutputTokens <= 0) {
      throw new Error(`${run.runId}: invalid CLI per-call output reservation (${String(run.budgets.perCallMaxOutputTokens)})`);
    }
    equalField(run.inputReservation, reference.run.inputReservation, 'input reservation');
    equalField(run.tersetFormat, reference.run.tersetFormat, 'Terset format');
    for (const format of ACCURACY_FORMATS) equalField(questionSet(run.rows.filter((row) => row.model === model && row.format === format)), referenceQuestions, 'question set');
  }
  const earlierRuns = earlier.map(({ source, raw }) => {
    const run = AccuracyRunFile.parse(raw);
    const runId = basename(source.path, '.json');
    if (run.runId !== runId) throw new Error(`${source.path} holds run ${run.runId}, not ${runId}`);
    validateRun(run, EARLIER_MODELS);
    if (run.models.length !== 1 || run.models[0]?.id !== source.model) throw new Error(`${run.runId}: the run must hold only ${source.model}`);
    equalField(Object.entries(run.dataHashes).sort(), Object.entries(reference.run.dataHashes).sort(), 'data hashes');
    equalField(run.upstreamSha, reference.run.upstreamSha, 'upstream commit');
    const order = tersetFormatSchema.options;
    if (order.indexOf(run.tersetFormat) >= order.indexOf(reference.run.tersetFormat)) throw new Error(`${run.runId}: an earlier run must use an earlier format than ${reference.run.tersetFormat}`);
    return { runId: run.runId, runOn: basename(dirname(source.path)), publishedPath: dirname(source.path), modelName: MODEL_NAMES[source.model], tersetFormat: run.tersetFormat };
  });
  const publishedByModel = new Map(runs.map((item) => [item.model, item.run]));
  const earlierEffortRuns = earlierEffort.map(({ source, raw }) => {
    const run = AccuracyRunFile.parse(raw);
    const runId = basename(source.path, '.json');
    if (run.runId !== runId) throw new Error(`${source.path} holds run ${run.runId}, not ${runId}`);
    validateRun(run, [source.model]);
    if (run.models.length !== 1 || run.models[0]?.id !== source.model) throw new Error(`${run.runId}: the run must hold only ${source.model}`);
    equalField(Object.entries(run.dataHashes).sort(), Object.entries(reference.run.dataHashes).sort(), 'data hashes');
    equalField(run.upstreamSha, reference.run.upstreamSha, 'upstream commit');
    equalField(run.tersetFormat, reference.run.tersetFormat, 'Terset format');
    for (const format of ACCURACY_FORMATS) {
      equalField(questionSet(run.rows.filter((row) => row.model === source.model && row.format === format)), referenceQuestions, 'question set');
    }
    const effortRaw = run.collection?.reasoningEffort;
    const effortParsed = ReasoningEffortSchema.safeParse(effortRaw);
    if (!effortParsed.success) throw new Error(`${run.runId}: an archived effort run must record a valid reasoningEffort`);
    const effort = effortParsed.data;
    const active = publishedByModel.get(source.model);
    if (!active) throw new Error(`${run.runId}: no published run for ${source.model}`);
    const activeEffortRaw = active.collection?.reasoningEffort;
    const activeEffortParsed = ReasoningEffortSchema.safeParse(activeEffortRaw);
    if (!activeEffortParsed.success) {
      throw new Error(`${run.runId}: published run ${active.runId} must record a valid reasoningEffort to archive an earlier effort`);
    }
    if (active.runId === run.runId) throw new Error(`${run.runId}: archived effort run duplicates the published run`);
    if (activeEffortParsed.data === effort) {
      throw new Error(`${run.runId}: archived effort run must differ in reasoningEffort from ${active.runId}`);
    }
    return {
      runId: run.runId,
      runOn: basename(dirname(source.path)),
      publishedPath: dirname(source.path),
      modelName: MODEL_NAMES[source.model],
      tersetFormat: run.tersetFormat,
      reasoningEffort: effort,
    };
  });
  const allIds = [...runs.map((item) => item.run.runId), ...earlierRuns.map((item) => item.runId), ...earlierEffortRuns.map((item) => item.runId)];
  if (new Set(allIds).size !== allIds.length) {
    throw new Error('A run id is listed more than once across published, earlier and archived effort runs');
  }
  const toonQuestions = new Map(loadSuite('toon').questions.map((question) => [question.id, question]));
  const models = runs.map(({ run, model }): AccuracyModel => {
    const settings = modelIn(run, model);
    const hasAnyText = run.rows.some((row) => row.text !== undefined);
    const computeLastLine = requireLastLine || hasAnyText;
    if (computeLastLine) {
      const missingText = run.rows.find((row) => row.text === undefined);
      if (missingText !== undefined) {
        throw new Error(`${run.runId}: missing answer text for ${missingText.format} ${missingText.questionId}`);
      }
      const unknownQuestion = run.rows.find((row) => !toonQuestions.has(row.questionId));
      if (unknownQuestion !== undefined) {
        throw new Error(`${run.runId}: unknown question ${unknownQuestion.questionId} for final-line scoring`);
      }
    }
    const reasoningEffort = run.collection?.reasoningEffort === undefined
      ? undefined
      : ReasoningEffortSchema.parse(run.collection.reasoningEffort);
    return {
      id: model, name: MODEL_NAMES[model],
      via: run.mode,
      ...(reasoningEffort !== undefined ? { reasoningEffort } : {}),
      inputTokensFrom: run.mode === 'http' ? 'model-report' : 'o200k_base',
      inputPerMillion: settings.price.inputPerMillion,
      outputPerMillion: settings.price.outputPerMillion,
      priceSource: settings.price.sourceUrl,
      priceReadOn: settings.price.dateRead,
      rows: runScores(run, settings, ACCURACY_FORMATS, 'ALL', computeLastLine ? toonQuestions : undefined),
      paired: pairedCompact(run.rows, model),
      ...(computeLastLine ? { pairedLastLine: pairedCompact(lastLineRows(run.rows, toonQuestions), model) } : {}),
    };
  });
  return AccuracyFileSchema.parse({
    publishedRuns: runs.map(({ run, source, model }) => ({
      runId: run.runId,
      runOn: basename(dirname(source.path)),
      publishedPath: dirname(source.path),
      model,
      failedRequests: run.failures.length,
    })),
    earlierRuns,
    ...(earlierEffortRuns.length ? { earlierEffortRuns } : {}),
    tersetFormat: reference.run.tersetFormat,
    upstreamSha: reference.run.upstreamSha,
    questions: models[0]?.rows[0]?.total,
    datasets: new Set(reference.run.rows.map((row) => row.dataset)).size,
    calls: runs.reduce((sum, item) => sum + item.run.rows.length, 0),
    failedCalls: runs.reduce((sum, item) => sum + item.run.failures.length, 0),
    models,
    kinds: kindRows(runs),
  });
}

/** The file `pnpm accuracy` writes, as text. */
export function accuracyText(): string {
  equalField(PUBLISHED_RUNS.map((source) => source.model), MODELS, 'model list (one run per model, in model order)');
  const read = (path: string): unknown => JSON.parse(readFileSync(`${REPO}${path}`, 'utf8')) as unknown;
  const runs = PUBLISHED_RUNS.map((source) => read(source.path));
  const earlier = EARLIER_RUNS.map((source): EarlierRun => ({ source, raw: read(source.path) }));
  const earlierEffort = EARLIER_EFFORT_RUNS.map((source): EarlierEffortRun => ({ source, raw: read(source.path) }));
  return `${JSON.stringify(buildAccuracy(runs, PUBLISHED_RUNS, earlier, true, earlierEffort), null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const realText = realAccuracyText();
  const real400Text = real400AccuracyText();
  const weatherTexts = WEATHER_RERUN_FORMATS.map((format) => [format, weatherAccuracyText(format)] as const);
  const mixedRowsText = mixedRowsAccuracyText();
  const budgetsText = budgetsAccuracyText();
  const writeProfile = await writeProfileText();
  const readBack = readBackText();
  const healthText = healthAccuracyText();
  const flatBaselines = flatBaselinesText();
  writeFileSync(OUTPUT, accuracyText());
  const stressText = stressAccuracyText();
  writeFileSync(STRESS_OUTPUT, stressText);
  writeFileSync(REAL_ACCURACY_OUTPUT, realText);
  writeFileSync(REAL_400_ACCURACY_OUTPUT, real400Text);
  for (const [format, text] of weatherTexts) writeFileSync(WEATHER_ACCURACY_OUTPUTS[format], text);
  writeFileSync(MIXED_ROWS_ACCURACY_OUTPUT, mixedRowsText);
  writeFileSync(BUDGETS_ACCURACY_OUTPUT, budgetsText);
  writeFileSync(WRITE_PROFILE_OUTPUT, writeProfile);
  writeFileSync(READ_BACK_OUTPUT, readBack);
  writeFileSync(HEALTH_ACCURACY_OUTPUT, healthText);
  writeFileSync(FLAT_BASELINES_OUTPUT, flatBaselines);
  console.log(`Updated accuracy data from ${String(PUBLISHED_RUNS.length)} TOON runs and ${String(STRESS_PUBLISHED_RUNS.length)} stress runs. pnpm generate writes the README tables.`);
  console.log('Updated the flat-table CSV and Markdown baseline data.');
  console.log(`Updated the Health MCP accuracy data from ${String(HEALTH_PUBLISHED_RUNS.length)} run.`);
  console.log('Updated real accuracy data for the 40-question and 400-question suites.');
  console.log(`Updated the weather accuracy comparisons for Terset ${WEATHER_RERUN_FORMATS.join(' and ')}.`);
  console.log('Updated the mixed-rows and budgets accuracy comparisons.');
  console.log('Updated the write profile result.');
}
