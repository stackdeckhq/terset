// Builds src/data/flat-baselines-results.json from the published Gemini Helium 4-format
// and CSV/Markdown flat-table runs. Verifies identical questions, Format 1.7, and 0 tool calls.
import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { pairedAccuracy } from '../../../bench/src/report.ts';
import { tersetFormatSchema } from '../../../bench/src/schema.ts';
import { FLAT_BASELINE_FORMATS, FlatBaselinesFileSchema } from '../src/data/flat-baselines-schema.ts';
import type { FlatBaselineFormat, FlatBaselinesFile } from '../src/data/flat-baselines-schema.ts';
import { RunFile, equalField, validateRun, wilson95 } from './accuracy-runs.ts';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
export const FLAT_BASELINES_OUTPUT = fileURLToPath(new URL('../src/data/flat-baselines-results.json', import.meta.url));

const DATASETS = ['tabular', 'analytics', 'github'] as const;
const DATASET_SET = new Set<string>(DATASETS);

export const FLAT_BASELINES_SOURCES = {
  main: 'bench/published/2026-12-20/accuracy17-helium-2026-12-20.json',
  csvMd: 'bench/published/2026-12-20/accuracy17-helium-csv-md-2026-12-20.json',
} as const;

const FlatRunFile = RunFile.extend({ tersetFormat: tersetFormatSchema });
const CsvMdRow = z.object({
  model: z.string(),
  format: z.enum(['csv', 'markdown-table']),
  dataset: z.string(),
  questionId: z.string(),
  correct: z.boolean(),
  inputTokens: z.number().int().positive(),
  outputTokens: z.number().int().nonnegative(),
  toolInvocations: z.literal(0).optional(),
});
const CsvMdRunFile = z.object({
  runId: z.string(),
  status: z.literal('complete'),
  mode: z.enum(['http', 'codex', 'agy', 'claude']),
  tersetFormat: tersetFormatSchema,
  upstreamSha: z.string().regex(/^[0-9a-f]{40}$/u),
  dataHashes: z.record(z.string(), z.string()),
  tokenizer: z.string().min(1),
  inputReservation: z.object({ margin: z.number(), allowance: z.number() }),
  plannedCalls: z.number().int().positive(),
  collection: z.object({ reasoningEffort: z.string().min(1).optional() }).optional(),
  models: z.array(z.object({ id: z.string() })).length(1),
  rows: z.array(CsvMdRow),
  failures: z.array(z.object({ model: z.string(), format: z.string(), dataset: z.string(), questionId: z.string(), status: z.enum(['reserved', 'failed']) })),
});

const FrozenQuestionsSchema = z.array(z.object({ dataset: z.string(), id: z.string() }));

function frozenFlatKeys(): string[] {
  const raw: unknown = JSON.parse(readFileSync(`${REPO}bench/data/questions.json`, 'utf8'));
  return FrozenQuestionsSchema.parse(raw)
    .filter((item) => DATASET_SET.has(item.dataset))
    .map((item) => `${item.dataset}:${item.id}`)
    .sort();
}

type SimpleRow = { readonly model: string; readonly format: string; readonly dataset: string; readonly questionId: string; readonly correct: boolean; readonly inputTokens: number; readonly outputTokens: number };

function formatSummary(rows: readonly SimpleRow[], format: FlatBaselineFormat) {
  const matched = rows.filter((row) => row.format === format && DATASET_SET.has(row.dataset));
  if (matched.length === 0) throw new Error(`No flat-table rows for format ${format}`);
  const correct = matched.filter((row) => row.correct).length;
  const total = matched.length;
  const { low, high } = wilson95(correct, total);
  return {
    format,
    correct,
    total,
    low,
    high,
    inputTokens: matched.reduce((sum, row) => sum + row.inputTokens, 0),
    outputTokens: matched.reduce((sum, row) => sum + row.outputTokens, 0),
  };
}

function questionKeys(rows: readonly SimpleRow[], format: string): string[] {
  const keys = rows
    .filter((row) => row.format === format && DATASET_SET.has(row.dataset))
    .map((row) => `${row.dataset}:${row.questionId}`)
    .sort();
  if (new Set(keys).size !== keys.length) throw new Error(`Duplicate question keys for format ${format}`);
  return keys;
}

export function buildFlatBaselines(mainRaw: unknown, csvMdRaw: unknown): FlatBaselinesFile {
  const mainRun = FlatRunFile.parse(mainRaw);
  const csvMdRun = CsvMdRunFile.parse(csvMdRaw);
  validateRun(mainRun, ['gemini-helium']);
  if (mainRun.models.length !== 1) throw new Error('Main flat baseline run must have exactly one model');
  if (csvMdRun.rows.length !== csvMdRun.plannedCalls) throw new Error('CSV/Markdown run is incomplete');
  if (csvMdRun.mode !== 'http' && csvMdRun.rows.some((row) => row.toolInvocations !== 0)) {
    throw new Error('CSV/Markdown subscription run must record toolInvocations === 0 on every row');
  }
  const mainModel = mainRun.models[0];
  const csvMdModel = csvMdRun.models[0];
  if (!mainModel || !csvMdModel || mainModel.id !== 'gemini-helium' || csvMdModel.id !== mainModel.id) {
    throw new Error('Flat baseline runs must both target gemini-helium');
  }
  if (mainRun.rows.some((row) => row.model !== mainModel.id) || csvMdRun.rows.some((row) => row.model !== csvMdModel.id)) {
    throw new Error('Flat baseline rows must all belong to gemini-helium');
  }
  if (mainRun.tersetFormat !== csvMdRun.tersetFormat) throw new Error('Flat baseline runs disagree on Terset format');
  if (mainRun.upstreamSha !== csvMdRun.upstreamSha) throw new Error('Flat baseline runs disagree on upstream commit');
  if (mainRun.mode !== csvMdRun.mode) throw new Error('Flat baseline runs disagree on mode');
  equalField(csvMdRun.dataHashes, mainRun.dataHashes, 'data hashes');
  equalField(csvMdRun.tokenizer, mainRun.tokenizer, 'tokenizer');
  equalField(csvMdRun.inputReservation, mainRun.inputReservation, 'input reservation');
  const mainEffort = mainRun.collection?.reasoningEffort;
  const csvMdEffort = csvMdRun.collection?.reasoningEffort;
  if (!mainEffort || !csvMdEffort || mainEffort !== csvMdEffort) {
    throw new Error('Flat baseline runs must both record the same explicit reasoningEffort');
  }
  const effort = mainEffort;

  const answeredCsvMd = new Set(csvMdRun.rows.map((row) => `${row.model}\0${row.format}\0${row.dataset}\0${row.questionId}`));
  for (const failure of csvMdRun.failures) {
    if (!answeredCsvMd.has(`${failure.model}\0${failure.format}\0${failure.dataset}\0${failure.questionId}`)) {
      throw new Error(`CSV/Markdown run has unresolved failure for ${failure.format} ${failure.dataset}:${failure.questionId}`);
    }
  }

  const expectedKeys = frozenFlatKeys();
  if (csvMdRun.rows.some((row) => !DATASET_SET.has(row.dataset))) {
    throw new Error('CSV/Markdown run contains rows outside the three selected flat datasets');
  }
  if (csvMdRun.rows.length !== expectedKeys.length * 2) {
    throw new Error('CSV/Markdown run row count must equal twice the frozen flat question count');
  }
  for (const format of ['terset', 'json-compact', 'json-pretty', 'toon'] as const) {
    equalField(questionKeys(mainRun.rows, format), expectedKeys, `${format} question set`);
  }
  for (const format of ['csv', 'markdown-table'] as const) {
    equalField(questionKeys(csvMdRun.rows, format), expectedKeys, `${format} question set`);
  }

  const combinedRows = [
    ...mainRun.rows.filter((row) => DATASET_SET.has(row.dataset)),
    ...csvMdRun.rows.filter((row) => DATASET_SET.has(row.dataset)),
  ];

  const rows = FLAT_BASELINE_FORMATS.map((format) => formatSummary(combinedRows, format));
  const paired = (['csv', 'markdown-table'] as const).map((comparisonFormat) => {
    const tersetRows = mainRun.rows.filter((row) => row.format === 'terset' && DATASET_SET.has(row.dataset));
    const otherByKey = new Map(
      csvMdRun.rows
        .filter((row) => row.format === comparisonFormat && DATASET_SET.has(row.dataset))
        .map((row) => [`${row.dataset}:${row.questionId}`, row.correct] as const),
    );
    let tersetOnlyWins = 0;
    let otherOnlyWins = 0;
    let bothRight = 0;
    let bothWrong = 0;
    for (const row of tersetRows) {
      const otherCorrect = otherByKey.get(`${row.dataset}:${row.questionId}`);
      if (otherCorrect === undefined) throw new Error(`Incomplete paired rows for ${comparisonFormat}`);
      if (row.correct && otherCorrect) bothRight += 1;
      else if (row.correct) tersetOnlyWins += 1;
      else if (otherCorrect) otherOnlyWins += 1;
      else bothWrong += 1;
    }
    const { pValue } = pairedAccuracy(tersetOnlyWins, otherOnlyWins, tersetRows.length);
    return {
      comparisonFormat,
      tersetOnlyWins,
      otherOnlyWins,
      bothRight,
      bothWrong,
      pValue: Number(pValue.toPrecision(12)),
    };
  });

  return FlatBaselinesFileSchema.parse({
    tersetFormat: mainRun.tersetFormat,
    upstreamSha: mainRun.upstreamSha,
    model: {
      id: mainModel.id,
      name: 'Gemini Helium',
      via: mainRun.mode,
      reasoningEffort: effort,
    },
    datasets: DATASETS,
    questions: expectedKeys.length,
    publishedRuns: [
      {
        runId: mainRun.runId,
        runOn: basename(dirname(FLAT_BASELINES_SOURCES.main)),
        publishedPath: dirname(FLAT_BASELINES_SOURCES.main),
        failedRequests: mainRun.failures.length,
      },
      {
        runId: csvMdRun.runId,
        runOn: basename(dirname(FLAT_BASELINES_SOURCES.csvMd)),
        publishedPath: dirname(FLAT_BASELINES_SOURCES.csvMd),
        failedRequests: csvMdRun.failures.length,
      },
    ],
    rows,
    paired,
  });
}

export function flatBaselinesText(): string {
  const read = (path: string): unknown => JSON.parse(readFileSync(`${REPO}${path}`, 'utf8')) as unknown;
  const file = buildFlatBaselines(read(FLAT_BASELINES_SOURCES.main), read(FLAT_BASELINES_SOURCES.csvMd));
  return `${JSON.stringify(file, null, 2)}\n`;
}
