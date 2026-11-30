import type { FormatVersion } from '../lib/format.ts';
import { formatCount } from './bench.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import type { WeatherAccuracyFile as Weather12AccuracyFile } from './weather-accuracy.ts';
import { pairedTestCells } from './workload-400.ts';
import { NEAR_TIE, NO_ANSWER, WORKLOAD_DATASET_LABELS, WORKLOAD_MODEL_NAMES, WORKLOAD_TERSET_FORMAT, blob, listPhrase } from './workload.ts';

/** The format the weather rerun encoded with. */
export const WEATHER_12_TERSET_FORMAT = '1.2' satisfies FormatVersion;

type Model = Weather12AccuracyFile['models'][number];
type Format = keyof Model['scores'];
const LABELS = {
  'json-compact': 'Compact JSON',
  toon: 'TOON',
  'terset-1.1': 'Terset 1.1',
  terset: 'Terset 1.2',
} satisfies Record<Format, string>;
const FORMATS: readonly Format[] = ['json-compact', 'toon', 'terset-1.1', 'terset'];

export const WEATHER_12_TITLE = 'The closest run with model answers';
export const WEATHER_12_PAIRED_TITLE = 'Terset 1.2 against each format';
export const WEATHER_12_WRONG_TITLE = 'Terset 1.2: wrong answers and run files';
export const WEATHER_12_SCORE_HEAD = ['Model', 'Format', 'Correct', 'Input tokens'] as const;
export const WEATHER_12_PAIRED_HEAD = [
  'Model', 'Terset 1.2 against', 'Only 1.2 right', 'Only the other right',
  '1.2 input tokens', 'Gap, points', '95% interval, points', 'Exact p',
] as const;

export function weather12Intro(file: Weather12AccuracyFile): readonly string[] {
  return [
    `Both models answered the same ${formatCount(file.questions)} weather questions again with Terset 1.2. Each prompt included the whole forecast grid.`,
    'The compact JSON, TOON and Terset 1.1 results come from the earlier 400-question runs on the same weather questions.',
    `Code scored each answer against the frozen answer key. Each call had an output limit of ${formatCount(file.perCallMaxOutputTokens)} tokens.`,
  ];
}

function tokensFewer(value: number): string {
  if (value === 0) return 'the same';
  return `${Math.abs(value).toFixed(1)}% ${value > 0 ? 'fewer' : 'more'}`;
}

export function weather12ResultLines(file: Weather12AccuracyFile): readonly string[] {
  const lines = file.models.map(({ id, scores, paired }) => {
    const baseline = paired.find(({ comparisonFormat }) => comparisonFormat === 'json-compact');
    if (baseline === undefined) throw new Error(`${id} has no compact JSON comparison`);
    return `${WORKLOAD_MODEL_NAMES[id]} got ${formatCount(scores.terset.correct)} of ${formatCount(file.questions)} right with Terset 1.2 and used ${tokensFewer(baseline.inputTokensFewerPct)} input tokens than compact JSON.`;
  });
  if (file.models.every(({ paired }) => paired.every(({ pValue }) => pValue >= 0.05))) {
    lines.push('None of the paired tests found a statistically significant accuracy difference.');
  }
  return lines;
}

export function weather12ScoreRows(file: Weather12AccuracyFile): readonly (readonly string[])[] {
  return file.models.flatMap(({ id, scores }) => FORMATS.map((format) => [
    WORKLOAD_MODEL_NAMES[id], LABELS[format],
    `${formatCount(scores[format].correct)} of ${formatCount(file.questions)}`,
    formatCount(scores[format].inputTokens),
  ]));
}

export const WEATHER_12_PAIRED_NOTE = 'Each pair uses the same question. The exact p-value comes from a two-sided McNemar test. All questions use one file, so treat these results as descriptive.';

export function weather12PairedRows(file: Weather12AccuracyFile): readonly (readonly string[])[] {
  return file.models.flatMap(({ id, paired }) => paired.map((row) => {
    const { gap, interval, p } = pairedTestCells(row);
    return [
      WORKLOAD_MODEL_NAMES[id], LABELS[row.comparisonFormat],
      formatCount(row.tersetOnly), formatCount(row.otherOnly), tokensFewer(row.inputTokensFewerPct),
      gap, interval, p,
    ];
  }));
}

export function weather12WrongAnswers(file: Weather12AccuracyFile) {
  return file.models.flatMap(({ id, wrongAnswers }) => wrongAnswers.map((answer) => ({
    ...answer, model: WORKLOAD_MODEL_NAMES[id],
  })));
}

export const WEATHER_12_WRONG_HEAD = ['Model', 'Question', 'Expected', 'Model said'] as const;

export type Weather12WrongRow = readonly [model: string, question: string, expected: string, said: string];

export function weather12WrongRows(file: Weather12AccuracyFile): readonly Weather12WrongRow[] {
  return weather12WrongAnswers(file).map((answer) => [
    answer.model,
    `${answer.questionId}: ${answer.prompt}`,
    answer.expected,
    answer.hitOutputCap ? NO_ANSWER : answer.text,
  ]);
}

/** "1 wrong of 400 Terset 1.2 answers, on GPT 6.2 Sol." Names the models that missed. */
export function weather12WrongSummary(file: Weather12AccuracyFile): string {
  const answers = file.questions * file.models.length;
  const wrong = weather12WrongAnswers(file);
  const head = `${formatCount(wrong.length)} wrong of ${formatCount(answers)} Terset 1.2 answers`;
  if (wrong.length === 0) return `${head}.`;
  const perModel = file.models
    .filter(({ wrongAnswers }) => wrongAnswers.length > 0)
    .map(({ id, wrongAnswers }) => (wrong.length === wrongAnswers.length
      ? WORKLOAD_MODEL_NAMES[id]
      : `${formatCount(wrongAnswers.length)} on ${WORKLOAD_MODEL_NAMES[id]}`));
  return `${head}, on ${listPhrase(perModel)}.`;
}

/** The link after the pointer, to the weather 1.2 section. */
export const WEATHER_12_POINTER_LINK = `See ${WEATHER_12_TITLE.toLowerCase()} below.`;

/** The weather file's offline counts. Throws unless exactly one real file is the run's dataset. */
function weatherCounts(file: Weather12AccuracyFile, real: RealData): RealData['files'][number] {
  const matches = real.files.filter(({ path }) => path.includes(file.dataset));
  const [grid] = matches;
  if (grid === undefined || matches.length !== 1) throw new Error(`Expected one real file for ${file.dataset}, found ${String(matches.length)}`);
  return grid;
}

/**
 * Why the 1.2 run is the guide to the default format: offline, the default text is smaller than
 * the 1.2 text, by less than NEAR_TIE of it, and nearer to it than the 1.1 text. Throws when not.
 */
export function weather12CloseLine(file: Weather12AccuracyFile, real: RealData): string {
  const grid = weatherCounts(file, real);
  const run = grid.tersetByFormat[WEATHER_12_TERSET_FORMAT];
  const gap = run - grid.terset;
  if (gap <= 0) throw new Error(`Terset ${DEFAULT_FORMAT} is not smaller than Terset ${WEATHER_12_TERSET_FORMAT} on ${file.dataset}`);
  if (gap >= NEAR_TIE * run) throw new Error(`Terset ${DEFAULT_FORMAT} is ${String(gap)} tokens off Terset ${WEATHER_12_TERSET_FORMAT}; too far to call the run close`);
  if (Math.abs(grid.tersetByFormat[WORKLOAD_TERSET_FORMAT] - grid.terset) <= gap) throw new Error(`Terset ${WORKLOAD_TERSET_FORMAT} is as near Terset ${DEFAULT_FORMAT}; the ${WEATHER_12_TERSET_FORMAT} run is not the closest`);
  return `This is the closest run with model answers to Terset ${DEFAULT_FORMAT}. Offline, the Terset ${DEFAULT_FORMAT} text of the weather file is ${formatCount(gap)} ${gap === 1 ? 'token' : 'tokens'} smaller than the Terset ${WEATHER_12_TERSET_FORMAT} text.`;
}

/** The offline count of the default format beside the 1.2 count, for the score table. The default format has no model run. */
export function weather12OfflineNote(file: Weather12AccuracyFile, real: RealData): string {
  const grid = weatherCounts(file, real);
  return `Terset ${DEFAULT_FORMAT} has no model run. Offline, with ${real.tokenizer}, the file alone is ${formatCount(grid.terset)} tokens in Terset ${DEFAULT_FORMAT} and ${formatCount(grid.tersetByFormat[WEATHER_12_TERSET_FORMAT])} in Terset ${WEATHER_12_TERSET_FORMAT}.`;
}

/**
 * The note for the format 1.1 weather results: they hold for 1.1, and the later 1.2 run used fewer tokens than TOON.
 * Throws when Terset 1.2 did not use fewer input tokens than TOON on every model.
 */
export function weather12Pointer(file: Weather12AccuracyFile): string {
  const parts = file.models.map(({ id, paired }, index) => {
    const toon = paired.find(({ comparisonFormat }) => comparisonFormat === 'toon');
    if (toon === undefined) throw new Error(`${id} has no TOON comparison`);
    if (toon.inputTokensFewerPct <= 0) throw new Error(`Terset 1.2 did not use fewer input tokens than TOON on ${id}`);
    const fewer = `${toon.inputTokensFewerPct.toFixed(1)}% fewer`;
    return index === 0 ? `${fewer} input tokens than TOON on ${WORKLOAD_MODEL_NAMES[id]}` : `${fewer} on ${WORKLOAD_MODEL_NAMES[id]}`;
  });
  return `A later run of the ${WORKLOAD_DATASET_LABELS[file.dataset]} with Terset ${WEATHER_12_TERSET_FORMAT} used ${listPhrase(parts)}.`;
}

export function weather12Links(file: Weather12AccuracyFile) {
  return file.models.flatMap(({ id, runs }) => ([['1.1', runs.full], ['1.2', runs.weather]] as const).flatMap(([format, { publishedPath, runId }]) => {
    const label = `${WORKLOAD_MODEL_NAMES[id]}, Terset ${format}`;
    return [
      { label: `${label} answers`, href: blob(`${publishedPath}/${runId}.json`) },
      { label: `${label} report`, href: blob(`${publishedPath}/${runId}.md`) },
    ];
  }));
}
