// The lines and table cells of a weather rerun on /workload. Every rerun file names its own
// Terset format, so one set of functions serves the 1.2 run and the 1.5 run alike.
import { formatCount } from './bench.ts';
import { DEFAULT_FORMAT, earlierRunsTag } from './versions.ts';
import type { WeatherAccuracyFile } from './weather-accuracy.ts';
import { pairedTestCells } from './workload-400.ts';
import { NO_ANSWER, WORKLOAD_DATASET_LABELS, WORKLOAD_MODEL_NAMES, WORKLOAD_TERSET_FORMAT, blob, listPhrase } from './workload.ts';

type Model = WeatherAccuracyFile['models'][number];
type Format = keyof Model['scores'];
const FORMATS: readonly Format[] = ['json-compact', 'toon', 'terset-1.1', 'terset'];

function rerunLabel(file: WeatherAccuracyFile): string {
  return `Terset ${file.tersetFormat}`;
}

function labels(file: WeatherAccuracyFile): Record<Format, string> {
  return {
    'json-compact': 'Compact JSON',
    toon: 'TOON',
    'terset-1.1': `Terset ${WORKLOAD_TERSET_FORMAT}`,
    terset: rerunLabel(file),
  };
}

/** The default format's run names its format in the title. An earlier run names it in its tag instead. */
export function weatherTitle(file: WeatherAccuracyFile): string {
  return file.tersetFormat === DEFAULT_FORMAT ? `${rerunLabel(file)} on the weather file` : 'The weather file, run again';
}

/** The heading tag: the default format's run is the current model result, any other is an earlier run. */
export function weatherTag(file: WeatherAccuracyFile): string {
  return file.tersetFormat === DEFAULT_FORMAT ? 'Model answers' : earlierRunsTag(file.tersetFormat);
}

export function weatherPairedTitle(file: WeatherAccuracyFile): string {
  return `${rerunLabel(file)} against each format`;
}

export function weatherWrongTitle(file: WeatherAccuracyFile): string {
  return `${rerunLabel(file)}: wrong answers and run files`;
}

export const WEATHER_SCORE_HEAD = ['Model', 'Format', 'Correct', 'Input tokens'] as const;

export function weatherPairedHead(file: WeatherAccuracyFile): readonly string[] {
  const version = file.tersetFormat;
  return [
    'Model', `${rerunLabel(file)} against`, `Only ${version} right`, 'Only the other right',
    `${version} input tokens`, 'Gap, points', '95% interval, points', 'Exact p',
  ];
}

export function weatherIntro(file: WeatherAccuracyFile): readonly string[] {
  return [
    `Both models answered the same ${formatCount(file.questions)} weather questions again with ${rerunLabel(file)}. Each prompt included the whole forecast grid.`,
    `The compact JSON, TOON and Terset ${WORKLOAD_TERSET_FORMAT} results come from the earlier 400-question runs on the same weather questions.`,
    `Code scored each answer against the frozen answer key. Each call had an output limit of ${formatCount(file.perCallMaxOutputTokens)} tokens.`,
  ];
}

function tokensFewer(value: number): string {
  if (value === 0) return 'the same';
  return `${Math.abs(value).toFixed(1)}% ${value > 0 ? 'fewer' : 'more'}`;
}

export function weatherResultLines(file: WeatherAccuracyFile): readonly string[] {
  const lines = file.models.map(({ id, scores, paired }) => {
    const baseline = paired.find(({ comparisonFormat }) => comparisonFormat === 'json-compact');
    if (baseline === undefined) throw new Error(`${id} has no compact JSON comparison`);
    return `${WORKLOAD_MODEL_NAMES[id]} got ${formatCount(scores.terset.correct)} of ${formatCount(file.questions)} right with ${rerunLabel(file)} and used ${tokensFewer(baseline.inputTokensFewerPct)} input tokens than compact JSON did in the earlier run.`;
  });
  if (file.models.every(({ paired }) => paired.every(({ pValue }) => pValue >= 0.05))) {
    lines.push('None of the paired tests found a statistically significant accuracy difference.');
  }
  return lines;
}

export function weatherScoreRows(file: WeatherAccuracyFile): readonly (readonly string[])[] {
  const label = labels(file);
  return file.models.flatMap(({ id, scores }) => FORMATS.map((format) => [
    WORKLOAD_MODEL_NAMES[id], label[format],
    `${formatCount(scores[format].correct)} of ${formatCount(file.questions)}`,
    formatCount(scores[format].inputTokens),
  ]));
}

export const WEATHER_PAIRED_NOTE = 'Each pair uses the same question. The exact p-value comes from a two-sided McNemar test. All questions use one file, so treat these results as descriptive.';

export function weatherPairedRows(file: WeatherAccuracyFile): readonly (readonly string[])[] {
  const label = labels(file);
  return file.models.flatMap(({ id, paired }) => paired.map((row) => {
    const { gap, interval, p } = pairedTestCells(row);
    return [
      WORKLOAD_MODEL_NAMES[id], label[row.comparisonFormat],
      formatCount(row.tersetOnly), formatCount(row.otherOnly), tokensFewer(row.inputTokensFewerPct),
      gap, interval, p,
    ];
  }));
}

export function weatherWrongAnswers(file: WeatherAccuracyFile) {
  return file.models.flatMap(({ id, wrongAnswers }) => wrongAnswers.map((answer) => ({
    ...answer, model: WORKLOAD_MODEL_NAMES[id],
  })));
}

export const WEATHER_WRONG_HEAD = ['Model', 'Question', 'Expected', 'Model said'] as const;

export type WeatherWrongRow = readonly [model: string, question: string, expected: string, said: string];

export function weatherWrongRows(file: WeatherAccuracyFile): readonly WeatherWrongRow[] {
  return weatherWrongAnswers(file).map((answer) => [
    answer.model,
    `${answer.questionId}: ${answer.prompt}`,
    answer.expected,
    answer.hitOutputCap ? NO_ANSWER : answer.text,
  ]);
}

/** "1 wrong of 400 Terset 1.5 answers, on GPT 6.2 Sol." Names the models that missed. */
export function weatherWrongSummary(file: WeatherAccuracyFile): string {
  const answers = file.questions * file.models.length;
  const wrong = weatherWrongAnswers(file);
  const head = `${formatCount(wrong.length)} wrong of ${formatCount(answers)} ${rerunLabel(file)} answers`;
  if (wrong.length === 0) return `${head}.`;
  const perModel = file.models
    .filter(({ wrongAnswers }) => wrongAnswers.length > 0)
    .map(({ id, wrongAnswers }) => (wrong.length === wrongAnswers.length
      ? WORKLOAD_MODEL_NAMES[id]
      : `${formatCount(wrongAnswers.length)} on ${WORKLOAD_MODEL_NAMES[id]}`));
  return `${head}, on ${listPhrase(perModel)}.`;
}

/** The link after the pointer, to the rerun's first section. */
export function weatherPointerLink(file: WeatherAccuracyFile): string {
  return `See the ${rerunLabel(file)} weather run.`;
}

/**
 * The note for the format 1.1 weather results: they hold for 1.1, and the later rerun used fewer tokens than TOON.
 * Throws when the rerun did not use fewer input tokens than TOON on every model.
 */
export function weatherPointer(file: WeatherAccuracyFile): string {
  const parts = file.models.map(({ id, paired }, index) => {
    const toon = paired.find(({ comparisonFormat }) => comparisonFormat === 'toon');
    if (toon === undefined) throw new Error(`${id} has no TOON comparison`);
    if (toon.inputTokensFewerPct <= 0) throw new Error(`${rerunLabel(file)} did not use fewer input tokens than TOON on ${id}`);
    const fewer = `${toon.inputTokensFewerPct.toFixed(1)}% fewer`;
    return index === 0 ? `${fewer} input tokens than TOON on ${WORKLOAD_MODEL_NAMES[id]}` : `${fewer} on ${WORKLOAD_MODEL_NAMES[id]}`;
  });
  return `A later run of the ${WORKLOAD_DATASET_LABELS[file.dataset]} with ${rerunLabel(file)} used ${listPhrase(parts)}.`;
}

export function weatherLinks(file: WeatherAccuracyFile) {
  return file.models.flatMap(({ id, runs }) => ([[WORKLOAD_TERSET_FORMAT, runs.full], [file.tersetFormat, runs.weather]] as const).flatMap(([format, { publishedPath, runId }]) => {
    const label = `${WORKLOAD_MODEL_NAMES[id]}, Terset ${format}`;
    return [
      { label: `${label} answers`, href: blob(`${publishedPath}/${runId}.json`) },
      { label: `${label} report`, href: blob(`${publishedPath}/${runId}.md`) },
    ];
  }));
}
