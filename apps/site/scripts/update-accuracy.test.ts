// Published rows are recomputed from small fixture runs, compared and kept in sync with the site.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PUBLISHED_17_RUNS, auditPublishedRuns } from '../../../bench/src/audit-last-line.ts';
import { DEFAULT_FORMAT } from '../src/data/versions.ts';
import { EARLIER_EFFORT_RUNS, EARLIER_RUNS, KIND_DATASETS, OUTPUT, PUBLISHED_RUNS, accuracyText, buildAccuracy, wilson95 } from './update-accuracy.ts';
import type { EarlierSource, PublishedSource } from './update-accuracy.ts';
import { REAL_PUBLISHED_RUNS } from './accuracy-real.ts';
import { REAL_400_PILOT_RUNS, REAL_400_PUBLISHED_RUNS } from './accuracy-real-400.ts';
import { STRESS_OUTPUT, STRESS_PUBLISHED_RUNS } from './accuracy-stress.ts';
import { WEATHER_PUBLISHED_RUNS } from './accuracy-weather.ts';
import { MIXED_ROWS_PUBLISHED_RUNS } from './accuracy-mixed-rows.ts';
import { BUDGETS_PUBLISHED_RUNS } from './accuracy-budgets.ts';
import { WRITE_PROFILE_PUBLISHED_RUN } from './write-profile.ts';
import { READ_BACK_PUBLISHED_RUN } from './read-back.ts';
import { HEALTH_PUBLISHED_RUNS } from './accuracy-health.ts';
import { FLAT_BASELINES_SOURCES } from './accuracy-flat-baselines.ts';
import { HEALTH_ACCURACY } from '../src/data/health-accuracy.ts';
import { FLAT_BASELINES } from '../src/data/flat-baselines.ts';
import { pairedCompact } from './accuracy-runs.ts';
import type { RunFile } from './accuracy-runs.ts';
import type { TersetFormat } from '../../../bench/src/schema.ts';
import { StressAccuracyFileSchema } from '../src/data/accuracy-stress-schema.ts';
import { ACCURACY_FORMATS, AccuracyFileSchema, AccuracyModelSchema } from '../src/data/accuracy-schema.ts';
import type { AccuracyFile } from '../src/data/accuracy-schema.ts';
import { REAL_ACCURACY } from '../src/data/real-accuracy.ts';
import { REAL_400_ACCURACY } from '../src/data/real-400-accuracy.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from '../src/data/weather-accuracy.ts';
import { MIXED_ROWS_ACCURACY } from '../src/data/mixed-rows-accuracy.ts';
import { BUDGETS_ACCURACY } from '../src/data/budgets-accuracy.ts';
import { WRITE_PROFILE_RUN } from '../src/data/write-profile-run.ts';
import { READ_BACK_RUN } from '../src/data/read-back-run.ts';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const OPUS = 'claude-opus-5-5';
const SOL = 'gpt-6.2-sol';
const OLD_SOL = 'gpt-6.1-sol';
const PRICES: Readonly<Record<string, readonly [number, number]>> = { [OPUS]: [4, 20], [SOL]: [2, 10] };
const DATASETS = Object.values(KIND_DATASETS).flat();

/** A run file as the harness writes it for this suite, with its Terset format. */
type FixtureRun = RunFile & { tersetFormat: TersetFormat };

/** The overall summary row of each format, as the harness writes it. */
function summaryOf(run: Pick<RunFile, 'rows' | 'models'>): RunFile['summary'] {
  return run.models.flatMap((model) => ACCURACY_FORMATS.map((format) => {
    const rows = run.rows.filter((row) => row.model === model.id && row.format === format);
    const correct = rows.filter((row) => row.correct).length;
    const inputTokens = rows.reduce((sum, row) => sum + row.inputTokens, 0);
    const outputTokens = rows.reduce((sum, row) => sum + row.outputTokens, 0);
    const { low, high } = wilson95(correct, rows.length);
    const totalCost = (inputTokens * model.price.inputPerMillion + outputTokens * model.price.outputPerMillion) / 1_000_000;
    return { model: model.id, format, dataset: 'ALL', metrics: { correct, total: rows.length, inputTokens, outputTokens, totalCost, wilson95: { lower: low, upper: high } } };
  }));
}

/**
 * One question per dataset, so 13 questions in each of the four formats. Format f misses the
 * question of dataset f, and input tokens grow with the format and the dataset.
 */
function fixtureRun(source: PublishedSource | EarlierSource, tersetFormat: TersetFormat = '1.5'): FixtureRun {
  const [inputPerMillion, outputPerMillion] = PRICES[source.model] ?? [1, 1];
  const rows = ACCURACY_FORMATS.flatMap((format, f) => DATASETS.map((dataset, d) => ({
    model: source.model, format, dataset, questionId: `q${String(d)}`, correct: d !== f,
    inputTokens: 100 + 10 * f + d, outputTokens: 5 + f, reservedInputTokens: 200,
  })));
  const models = [{ id: source.model, api: 'fixture', temperature: 'default', outputTokenParameter: 'max_tokens', price: { inputPerMillion, outputPerMillion, sourceUrl: 'https://example.invalid/prices', dateRead: '2026-11-17' } }];
  return {
    runId: basename(source.path, '.json'), fingerprint: 'fixture-plan', mode: 'http', status: 'complete',
    plannedCalls: rows.length, rows, failures: [], inputReservation: { margin: 1.25, allowance: 64 }, models,
    upstreamSha: 'a'.repeat(40), dataHashes: { 'datasets.json': 'd', 'questions.json': 'q' }, tokenizer: 'o200k_base',
    budgets: { perCallMaxOutputTokens: 2048 }, summary: summaryOf({ rows, models }), tersetFormat,
  };
}

const SOURCE: PublishedSource = { path: 'bench/published/2099-01-01/fixture-sol.json', model: SOL };
const SOURCES: readonly PublishedSource[] = [SOURCE];

const EARLIER_SOL: EarlierSource = { path: 'bench/published/2098-01-01/fixture-old-sol.json', model: OLD_SOL };

function freshRuns(): [FixtureRun] {
  return [fixtureRun(SOURCE)];
}

/** The same run answered through the Codex CLI: every row records zero tool invocations. */
function codexRun(): FixtureRun {
  const run = fixtureRun(SOURCE, DEFAULT_FORMAT);
  return { ...run, mode: 'codex', rows: run.rows.map((row) => ({ ...row, toolInvocations: 0 as const })) };
}

function build(runs: readonly FixtureRun[]): AccuracyFile {
  return buildAccuracy(runs, SOURCES);
}

function firstRow(run: RunFile): RunFile['rows'][number] {
  const row = run.rows[0];
  if (row === undefined) throw new Error('no row');
  return row;
}

describe('every published run', () => {
  const published = `${REPO}bench/published/`;
  // A missing folder lists no files, so the tests below fail on the comparison, not on loading the file.
  const runFiles = (existsSync(published) ? readdirSync(published, { recursive: true, encoding: 'utf8' }) : [])
    .filter((name) => name.endsWith('.json'))
    .map((name) => `bench/published/${name}`)
    .sort();

  it('lists one main run and one stress run per model', () => {
    expect(PUBLISHED_RUNS.map((source) => source.model)).toEqual([SOL, 'gemini-helium', OPUS, 'claude-sonnet-5-5', 'claude-haiku-5-5', 'gpt-6.1-terra', 'gpt-6-luna']);
    expect(STRESS_PUBLISHED_RUNS.map((source) => source.model)).toEqual([OPUS, OLD_SOL, 'claude-haiku-5-5']);
  });

  it('keeps the earlier main runs as history, two per earlier format', () => {
    expect(EARLIER_RUNS.map((source) => source.model)).toEqual([OPUS, SOL, OPUS, SOL, OPUS, OLD_SOL]);
  });

  it('lists every run file in bench/published in the script, so none is left out', () => {
    const sources = [
      ...PUBLISHED_RUNS, ...EARLIER_EFFORT_RUNS, ...EARLIER_RUNS, ...STRESS_PUBLISHED_RUNS, ...REAL_PUBLISHED_RUNS,
      ...REAL_400_PUBLISHED_RUNS, ...REAL_400_PILOT_RUNS, ...Object.values(WEATHER_PUBLISHED_RUNS).flat(),
      ...MIXED_ROWS_PUBLISHED_RUNS, ...Object.values(BUDGETS_PUBLISHED_RUNS), WRITE_PROFILE_PUBLISHED_RUN,
      READ_BACK_PUBLISHED_RUN, ...HEALTH_PUBLISHED_RUNS, { path: FLAT_BASELINES_SOURCES.csvMd },
    ];
    expect(sources.map((source) => source.path).sort()).toEqual(runFiles);
  });

  it('lists every run file in bench/published in the site data', () => {
    const site = JSON.parse(readFileSync(OUTPUT, 'utf8')) as AccuracyFile;
    const stress = StressAccuracyFileSchema.parse(JSON.parse(readFileSync(STRESS_OUTPUT, 'utf8')));
    const [sharedMixedRun, ...otherMixedRuns] = MIXED_ROWS_ACCURACY.models.map(({ runs }) => runs['1.5']);
    if (sharedMixedRun === undefined) throw new Error('No Terset 1.5 deploy log run');
    for (const run of otherMixedRuns) expect(run).toEqual(sharedMixedRun);
    const csvMdRun = FLAT_BASELINES.publishedRuns[1];
    if (csvMdRun === undefined) throw new Error('No CSV/Markdown published run');
    const runs = [
      ...site.publishedRuns, ...(site.earlierEffortRuns ?? []), ...site.earlierRuns, ...stress.publishedRuns, ...REAL_ACCURACY.publishedRuns,
      ...REAL_400_ACCURACY.publishedRuns, ...REAL_400_ACCURACY.pilotRuns,
      ...[WEATHER_12_ACCURACY, WEATHER_15_ACCURACY].flatMap(({ models }) => models.map(({ runs }) => runs.weather)),
      ...MIXED_ROWS_ACCURACY.models.flatMap(({ runs }) => [runs['1.2'], runs['1.3']]),
      sharedMixedRun, ...Object.values(BUDGETS_ACCURACY.publishedRuns), WRITE_PROFILE_RUN, READ_BACK_RUN,
      HEALTH_ACCURACY.publishedRun, csvMdRun,
    ];
    expect(runs.map((run) => `${run.publishedPath}/${run.runId}.json`).sort()).toEqual(runFiles);
  });
});

const CLI_SOURCES = [
  SOURCE,
  { model: 'gpt-6.1-terra', path: 'bench/published/2099-01-01/terra.json' },
  { model: 'gemini-helium', path: 'bench/published/2099-01-01/helium.json' },
  { model: 'claude-sonnet-5-5', path: 'bench/published/2099-01-01/sonnet.json' },
] as const;

function subscriptionRuns(): FixtureRun[] {
  return CLI_SOURCES.map((source) => {
    if (source.model === SOL) return codexRun();
    const run = fixtureRun(source, DEFAULT_FORMAT);
    run.mode = source.model === 'gemini-helium' ? 'agy' : source.model === 'claude-sonnet-5-5' ? 'claude' : 'codex';
    run.budgets.perCallMaxOutputTokens = 8192;
    for (const row of run.rows) row.toolInvocations = 0;
    for (const { price } of run.models) {
      price.inputPerMillion = 0;
      price.outputPerMillion = 0;
    }
    run.summary = summaryOf(run);
    return run;
  });
}

it('combines subscription runs with different reservations and missing list prices', () => {
  const file = buildAccuracy(subscriptionRuns(), CLI_SOURCES);
  expect(file.models.map((model) => [model.name, model.via, model.inputTokensFrom, model.inputPerMillion, model.outputPerMillion])).toEqual([
    ['GPT 6.2 Sol', 'codex', 'o200k_base', 2, 10],
    ['GPT 6.1 Terra', 'codex', 'o200k_base', 0, 0],
    ['Gemini Helium', 'agy', 'o200k_base', 0, 0],
    ['Claude Sonnet 5.5', 'claude', 'o200k_base', 0, 0],
  ]);
  const badCap = subscriptionRuns();
  const terra = badCap[1];
  if (!terra) throw new Error('Missing terra fixture');
  terra.budgets.perCallMaxOutputTokens = 0;
  expect(() => buildAccuracy(badCap, CLI_SOURCES)).toThrow(/invalid CLI per-call output reservation/u);
});

it.each(['agy', 'claude'] as const)('requires recorded zero tool invocations for %s', (mode) => {
  const runs = subscriptionRuns();
  const run = runs.find((item) => item.mode === mode);
  if (!run) throw new Error('Missing subscription fixture');
  const row = firstRow(run);
  delete row.toolInvocations;
  expect(() => buildAccuracy(runs, CLI_SOURCES)).toThrow(/zero tool invocations/u);
  Object.assign(row, { toolInvocations: 1 });
  expect(() => buildAccuracy(runs, CLI_SOURCES)).toThrow(/toolInvocations/u);
});

it('requires positive HTTP prices and compares HTTP caps even after a CLI run', () => {
  const sources = CLI_SOURCES.slice(0, 3);
  const runs = sources.map((source) => fixtureRun(source, DEFAULT_FORMAT));
  runs[0] = codexRun();
  const [, first, second] = runs;
  if (!first || !second) throw new Error('Missing HTTP fixtures');
  first.budgets.perCallMaxOutputTokens = 4096;
  expect(() => buildAccuracy(runs, sources)).toThrow(/per-call output cap/u);
  second.budgets.perCallMaxOutputTokens = 4096;
  expect(buildAccuracy(runs, sources).models.map((m) => m.inputTokensFrom)).toEqual(['o200k_base', 'model-report', 'model-report']);
  for (const { price } of second.models) price.inputPerMillion = 0;
  second.summary = summaryOf(second);
  expect(() => buildAccuracy(runs, sources)).toThrow(/positive/u);
});

it('pairs by question and sums both binomial tails against compact JSON', () => {
  const run = codexRun();
  for (const row of run.rows) {
    if (row.format === 'terset') row.correct = !['q0', 'q1'].includes(row.questionId);
    if (row.format === 'json-compact') row.correct = !['q0', 'q2', 'q3', 'q4', 'q5', 'q6'].includes(row.questionId);
  }
  run.rows.push(...run.rows.splice(0, 3));
  run.summary = summaryOf(run);
  const paired = build([run]).models[0]?.paired;
  expect(paired).toMatchObject({ tersetOnlyWins: 5, compactOnlyWins: 1, bothRight: 6, bothWrong: 1 });
  expect(paired?.pValue).toBeCloseTo(14 / 64, 14);
  for (const row of run.rows) row.correct = true;
  run.summary = summaryOf(run);
  expect(build([run]).models[0]?.paired.pValue).toBe(1);
  // 4 vs 3 discordant pairs should store exact 1 without float tail noise.
  for (const row of run.rows) {
    if (row.format === 'terset') row.correct = !['q0', 'q1', 'q2'].includes(row.questionId);
    if (row.format === 'json-compact') row.correct = !['q3', 'q4', 'q5', 'q6'].includes(row.questionId);
  }
  run.summary = summaryOf(run);
  expect(build([run]).models[0]?.paired.pValue).toBe(1);
  // Missing a json-compact pair must fail loudly.
  const droppedCompact = run.rows.filter((row) => !(row.format === 'json-compact' && row.questionId === 'q0'));
  expect(() => pairedCompact(droppedCompact, SOL)).toThrow(/incomplete compact JSON pairs/u);
  // Schema rejects mismatched paired counts and zero HTTP prices.
  const builtModel = build([run]).models[0];
  if (!builtModel) throw new Error('Missing built model');
  expect(() => AccuracyModelSchema.parse({ ...builtModel, paired: { ...builtModel.paired, bothRight: builtModel.paired.bothRight + 1 } })).toThrow(/Paired counts must agree/u);
  expect(() => AccuracyModelSchema.parse({ ...builtModel, via: 'http', inputTokensFrom: 'model-report', inputPerMillion: 0 })).toThrow(/HTTP prices must be positive/u);
});

describe('accuracy results', () => {
  it('keeps the committed file equal to the published runs', () => {
    expect(readFileSync(OUTPUT, 'utf8')).toBe(accuracyText());
  });

  it('takes each model from its one run, with every number recomputed from the raw rows', () => {
    const file = build(freshRuns());
    expect(file.questions).toBe(13);
    expect(file.datasets).toBe(13);
    expect(file.calls).toBe(13 * 4);
    expect(file.failedCalls).toBe(0);
    expect(file.publishedRuns).toEqual([
      { runId: 'fixture-sol', runOn: '2099-01-01', publishedPath: 'bench/published/2099-01-01', model: SOL, failedRequests: 0 },
    ]);
    expect(file.models.map((model) => [model.id, model.inputTokensFrom, model.inputPerMillion, model.outputPerMillion])).toEqual([
      [SOL, 'model-report', 2, 10],
    ]);
    // Input tokens per format: 13 questions at 100 + 10f + d, d from 0 to 12.
    const tokens = (f: number): number => 13 * (100 + 10 * f) + 78;
    for (const model of file.models) {
      const [inputPerMillion, outputPerMillion] = PRICES[model.id] ?? [0, 0];
      expect(model.rows.map((row) => [row.format, row.correct, row.total, row.inputTokens, row.outputTokens])).toEqual(
        ACCURACY_FORMATS.map((format, f) => [format, 12, 13, tokens(f), 13 * (5 + f)]),
      );
      for (const row of model.rows) {
        expect(row.totalCost, `${model.id} ${row.format}`).toBeCloseTo((row.inputTokens * inputPerMillion + row.outputTokens * outputPerMillion) / 1_000_000, 12);
        expect([row.low, row.high]).toEqual(Object.values(wilson95(12, 13)));
      }
    }
  });

  it('sums input tokens per data set, one row per kind, adding up to each row', () => {
    const file = build(freshRuns());
    expect(file.kinds.map((item) => [item.kind, item.datasets, item.questions])).toEqual(Object.entries(KIND_DATASETS).map(([kind, datasets]) => [kind, datasets, 1]));
    const keyed = file.kinds.find((item) => item.kind === 'keyed');
    expect(keyed?.models.map((model) => [model.id, model.inputTokens.terset, model.inputTokens['json-compact']])).toEqual([[SOL, 106, 116]]);
    for (const model of file.models) {
      for (const row of model.rows) {
        const summed = file.kinds.reduce((sum, item) => sum + (item.models.find((entry) => entry.id === model.id)?.inputTokens[row.format] ?? 0), 0);
        expect(summed, `${model.id} ${row.format}`).toBe(row.inputTokens);
      }
    }
  });

  it.each(['reserved', 'failed'] as const)('counts a retried %s request', (status) => {
    const runs = freshRuns();
    const row = firstRow(runs[0]);
    runs[0].failures.push({ model: row.model, format: row.format, dataset: row.dataset, questionId: row.questionId, status });
    const file = build(runs);
    expect(file.failedCalls).toBe(1);
    expect(file.publishedRuns.map((run) => run.failedRequests)).toEqual([1]);
  });

  it.each(['reserved', 'failed'] as const)('refuses an unanswered %s request', (status) => {
    const runs = freshRuns();
    runs[0].failures.push({ model: SOL, format: 'toon', dataset: 'keyed', questionId: 'not-asked', status });
    expect(() => build(runs)).toThrow(/a failed request was never answered/u);
  });

  it('refuses a run that holds another model too', () => {
    const runs = freshRuns();
    runs[0].models.push(...fixtureRun({ path: 'bench/published/2099-01-01/fixture-opus.json', model: OPUS }).models);
    expect(() => build(runs)).toThrow(/no display name for a model in the run/u);
  });

  it('counts a codex run with o200k_base, and refuses one that does not record zero tool invocations', () => {
    expect(build([codexRun()]).models.map((model) => model.inputTokensFrom)).toEqual(['o200k_base']);
    const untracked = codexRun();
    delete untracked.rows[0]?.toolInvocations;
    expect(() => build([untracked])).toThrow(/every codex answer must record zero tool invocations/u);
  });

  it('keeps the format of the runs, and a link to each earlier run of the same questions', () => {
    const file = buildAccuracy(freshRuns(), SOURCES, [{ source: EARLIER_SOL, raw: fixtureRun(EARLIER_SOL, '1.1') }]);
    expect(file.tersetFormat).toBe('1.5');
    expect(file.earlierRuns).toEqual([
      { runId: 'fixture-old-sol', runOn: '2098-01-01', publishedPath: 'bench/published/2098-01-01', modelName: 'GPT 6.1 Sol', tersetFormat: '1.1' },
    ]);
    expect(build(freshRuns()).earlierRuns).toEqual([]);
  });

  it('accepts Format 1.7 results and retains the Format 1.6 links', () => {
    const current = SOURCES.map((source) => fixtureRun(source, '1.7'));
    const file = buildAccuracy(current, SOURCES, [{ source: EARLIER_SOL, raw: fixtureRun(EARLIER_SOL, '1.6') }]);
    expect(file.tersetFormat).toBe('1.7');
    expect(file.earlierRuns.map((run) => run.tersetFormat)).toEqual(['1.6']);
  });

  it('refuses an earlier run with the same or a later format, or other questions', () => {
    const [sol] = freshRuns();
    sol.tersetFormat = '1.4';
    expect(() => buildAccuracy([sol], SOURCES, [{ source: EARLIER_SOL, raw: fixtureRun(EARLIER_SOL, '1.4') }])).toThrow(/must use an earlier format than 1.4/u);
    expect(() => buildAccuracy([sol], SOURCES, [{ source: EARLIER_SOL, raw: fixtureRun(EARLIER_SOL, '1.5') }])).toThrow(/must use an earlier format than 1.4/u);
  });

  it('tracks archived same-format runs at a different reasoning effort and refuses invalid, missing or duplicate cases', () => {
    const active = codexRun();
    active.collection = { reasoningEffort: 'medium' };
    const archivedSource: PublishedSource = { model: SOL, path: 'bench/published/2099-01-01/fixture-sol-low.json' };
    const archived = codexRun();
    archived.runId = 'fixture-sol-low';
    archived.collection = { reasoningEffort: 'low' };
    const file = buildAccuracy([active], [SOURCE], [], false, [{ source: archivedSource, raw: archived }]);
    expect(file.earlierEffortRuns).toEqual([
      { runId: 'fixture-sol-low', runOn: '2099-01-01', publishedPath: 'bench/published/2099-01-01', modelName: 'GPT 6.2 Sol', tersetFormat: DEFAULT_FORMAT, reasoningEffort: 'low' },
    ]);
    const sameEffort = codexRun();
    sameEffort.runId = 'fixture-sol-low';
    sameEffort.collection = { reasoningEffort: 'medium' };
    expect(() => buildAccuracy([active], [SOURCE], [], false, [{ source: archivedSource, raw: sameEffort }])).toThrow(/differ in reasoningEffort/u);
    expect(() => buildAccuracy([active], [SOURCE], [], false, [{ source: archivedSource, raw: archived }, { source: archivedSource, raw: archived }])).toThrow(/more than once/u);
    const missingActiveEffort = codexRun();
    delete missingActiveEffort.collection;
    expect(() => buildAccuracy([missingActiveEffort], [SOURCE], [], false, [{ source: archivedSource, raw: archived }])).toThrow(/must record a valid reasoningEffort/u);
    const invalidEffort = codexRun();
    invalidEffort.runId = 'fixture-sol-low';
    invalidEffort.collection = { reasoningEffort: 'typo' };
    expect(() => buildAccuracy([active], [SOURCE], [], false, [{ source: archivedSource, raw: invalidEffort }])).toThrow(/must record a valid reasoningEffort/u);
    const earlierCollide = fixtureRun(EARLIER_SOL, '1.1');
    const collideSource: PublishedSource = { model: SOL, path: 'bench/published/2099-01-01/fixture-old-sol.json' };
    const collideArchived = codexRun();
    collideArchived.runId = 'fixture-old-sol';
    collideArchived.collection = { reasoningEffort: 'low' };
    expect(() => buildAccuracy([active], [SOURCE], [{ source: EARLIER_SOL, raw: earlierCollide }], false, [{ source: collideSource, raw: collideArchived }])).toThrow(/more than once/u);
    expect(() => AccuracyFileSchema.parse({
      ...file,
      earlierEffortRuns: [{ ...file.earlierEffortRuns![0]!, tersetFormat: '1.6' }],
    })).toThrow(/match the current format/u);
    expect(() => AccuracyFileSchema.parse({
      ...file,
      earlierEffortRuns: [{ ...file.earlierEffortRuns![0]!, modelName: 'Unknown Model' }],
    })).toThrow(/published model/u);
    expect(() => AccuracyFileSchema.parse({
      ...file,
      earlierEffortRuns: [{ ...file.earlierEffortRuns![0]!, runId: file.publishedRuns[0]!.runId }],
    })).toThrow(/unique/u);
  });

  it.each([
    ['data hashes', (run: RunFile) => { run.dataHashes['datasets.json'] = 'different'; }],
    ['data hashes', (run: RunFile) => { run.dataHashes['questions.json'] = 'different'; }],
    ['upstream commit', (run: RunFile) => { run.upstreamSha = 'different'; }],
  ])('refuses an earlier run with differing %s', (field, change) => {
    const earlier = fixtureRun(EARLIER_SOL, '1.1');
    change(earlier);
    expect(() => buildAccuracy(freshRuns(), SOURCES, [{ source: EARLIER_SOL, raw: earlier }])).toThrow(`Published runs differ in ${field}`);
  });

  it('refuses a model list that differs, a missing run and a file that holds another run', () => {
    const [sol] = freshRuns();
    expect(() => buildAccuracy([sol, sol], [SOURCE, SOURCE])).toThrow(/model list/u);
    expect(() => buildAccuracy([], SOURCES)).toThrow(/Expected every published run/u);
    sol.runId = 'other';
    expect(() => build([sol])).toThrow(/fixture-sol.json holds run other, not fixture-sol/u);
  });

  it.each([
    ['question id', (run: RunFile) => { firstRow(run).questionId = 'different'; }],
    ['question dataset', (run: RunFile) => { firstRow(run).dataset = 'different'; }],
  ])('refuses a format whose %s differs from the others', (_field, change) => {
    const runs = freshRuns();
    change(runs[0]);
    expect(() => build(runs)).toThrow(/Published runs differ in question set/u);
  });

  it('refuses a summary that differs from the raw rows', () => {
    const runs = freshRuns();
    const row = runs[0].summary.find((item) => item.format === 'terset' && item.dataset === 'ALL');
    if (row === undefined) throw new Error('no summary row');
    row.metrics.correct += 1;
    expect(() => build(runs)).toThrow(/summary differs/u);
  });

  it('refuses missing calls', () => {
    const runs = freshRuns();
    runs[0].plannedCalls += 1;
    expect(() => build(runs)).toThrow(/planned calls/u);
  });

  it('refuses a dataset with no kind of data', () => {
    const runs = freshRuns();
    // Renamed in every run, so the question-set check still passes and the kind check is reached.
    for (const run of runs) for (const row of run.rows) if (row.dataset === 'keyed') row.dataset = 'mystery';
    expect(() => build(runs)).toThrow(/No kind of data for dataset mystery/u);
  });

  it('matches the harness Wilson interval', () => {
    const { low, high } = wilson95(241, 244);
    expect(low).toBeCloseTo(0.964481398748853, 12);
    expect(high).toBeCloseTo(0.9958099146273562, 12);
    expect(wilson95(30, 30).high).toBe(1);
    expect(wilson95(0, 30).low).toBe(0);
    expect(() => wilson95(3, 2)).toThrow();
  });

  it('throws explicitly when final-line scoring is required and a row lacks text or has an unknown question', () => {
    const missingTextRuns = freshRuns();
    expect(() => buildAccuracy(missingTextRuns, SOURCES, [], true)).toThrow(/missing answer text/u);

    const unknownQuestionRuns = freshRuns();
    for (const row of unknownQuestionRuns[0].rows) Object.assign(row, { text: '1' });
    expect(() => buildAccuracy(unknownQuestionRuns, SOURCES, [], true)).toThrow(/unknown question/u);
  });

  it('keeps the last-line audit manifest in sync with PUBLISHED_RUNS and matches recomputed scores', () => {
    expect(PUBLISHED_17_RUNS.map((entry) => `bench/${entry.path}`)).toEqual(PUBLISHED_RUNS.map((entry) => entry.path));
    const generated = JSON.parse(accuracyText()) as { models: { id: string; rows: { format: string; lastLineCorrect?: number }[] }[] };
    const audits = auditPublishedRuns();
    expect(generated.models).toHaveLength(audits.length);
    for (const [index, audit] of audits.entries()) {
      const model = generated.models[index];
      expect(model?.id).toBe(audit.model);
      for (const fmt of audit.formats) {
        const row = model?.rows.find((item) => item.format === fmt.format);
        expect(row?.lastLineCorrect, `${audit.label} ${fmt.format}`).toBe(fmt.lastLineCorrect);
      }
    }
  });
});
