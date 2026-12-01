// The mixed-rows section of /benchmark and /benchmark.md: an invented deploy log where a few
// rows lack the fields most rows have. Every figure comes from mixed-rows-accuracy-results.json,
// which scripts/accuracy-mixed-rows.ts builds from the published runs. No number is typed
// here. A claim the data no longer supports throws instead of printing.
import { formatCount } from './bench.ts';
import type { MixedRowsAccuracyFile } from './mixed-rows-accuracy.ts';
import { MIXED_ROWS_FORMATS } from './accuracy-ids.ts';
import { BASE_REFERENCE, WORKLOAD_MODEL_NAMES, blob, listPhrase } from './workload.ts';

type Model = MixedRowsAccuracyFile['models'][number];
type Format = (typeof MIXED_ROWS_FORMATS)[number];
type Score = Model['scores'][Format];

const LABELS = {
  'json-compact': 'Compact JSON',
  toon: 'TOON',
  'terset-1.2': 'Terset 1.2 (older)',
  'terset-1.3': 'Terset 1.3 (older)',
  'terset-1.5': 'Terset 1.5',
} satisfies Record<Format, string>;

/** The same names for running text. */
const TEXT_LABELS = {
  'json-compact': 'compact JSON',
  toon: 'TOON',
  'terset-1.2': 'Terset 1.2',
  'terset-1.3': 'Terset 1.3',
  'terset-1.5': 'Terset 1.5',
} satisfies Record<Format, string>;

/** Table order: the current Terset first, then the older versions, newest first. */
const ROW_ORDER = ['json-compact', 'toon', 'terset-1.5', 'terset-1.3', 'terset-1.2'] as const satisfies readonly Format[];

/** Below this p-value, a paired test counts as a significant accuracy difference. */
const SIGNIFICANT = 0.05;

export const MIXED_ROWS_TITLE = 'Lists where a few rows differ';
export const MIXED_ROWS_HEAD = ['Model', 'Format', 'Correct', 'Input tokens', 'Cost per correct answer', 'vs compact JSON'] as const;
export const MIXED_ROWS_TABLE_NOTE = 'Cost per correct answer is the total cost at list price divided by the correct answers. The last column compares it with compact JSON.';

/** Total cost at list price, input and output, divided by the correct answers. */
export function costPerCorrect(score: Pick<Score, 'totalCost' | 'correct'>): number {
  if (score.correct === 0) throw new Error('No correct answers to divide the cost by');
  return score.totalCost / score.correct;
}

/** The change in cost per correct answer against compact JSON, in percent. Negative is cheaper. */
function costChange(model: Model, format: Format): number {
  return (costPerCorrect(model.scores[format]) / costPerCorrect(model.scores['json-compact']) - 1) * 100;
}

/** "6.2% lower", "12.8% higher" or "the same", for the table. */
function changeCell(value: number): string {
  const rounded = Number(Math.abs(value).toFixed(1));
  if (rounded === 0) return 'the same';
  return `${rounded.toFixed(1)}% ${value < 0 ? 'lower' : 'higher'}`;
}

/** "30.4% less", "12.8% more" or "as much", for running text. */
function changeWords(value: number): string {
  const rounded = Number(Math.abs(value).toFixed(1));
  if (rounded === 0) return 'as much';
  return `${rounded.toFixed(1)}% ${value < 0 ? 'less' : 'more'}`;
}

const name = (model: Model): string => WORKLOAD_MODEL_NAMES[model.id];

export function mixedRowsIntro(file: MixedRowsAccuracyFile): readonly string[] {
  return [
    `The data is an invented deploy log with ${formatCount(file.logRows)} rows in log order. It holds ${formatCount(file.deployEvents)} deploy events, each with a nested service and a list of approvers. It also holds ${formatCount(file.shiftChanges)} shift changes and ${formatCount(file.notes)} notes, which lack those fields.`,
    `Each question filters the log by row position or by field values. Of the ${formatCount(file.questions)} questions, ${formatCount(file.countQuestions)} ask for a count and ${formatCount(file.listQuestions)} ask for a list of event ids in log order. Code scored each answer against the frozen answer key. Each call had an output limit of ${formatCount(file.perCallMaxOutputTokens)} tokens.`,
    'Terset keeps a table\'s columns when a few rows lack fields. Rows marked older ran earlier Terset versions on the same questions.',
  ];
}

export function mixedRowsMethod(file: MixedRowsAccuracyFile): readonly string[] {
  const prices = file.models.map((model) => `$${String(model.price.inputPerMillion)} and $${String(model.price.outputPerMillion)} on ${name(model)}`);
  return [
    'Each model answered every question once in each format, with the whole log in the prompt. Terset 1.3 and 1.5 ran separately on the same questions. We paired answers by question.',
    `Cost uses list prices per million input and output tokens: ${listPhrase(prices)}. Input tokens are as each model reported them.`,
    'The paired tests are exact two-sided McNemar tests on the same questions. All questions use one log, so treat the results as descriptive.',
  ];
}

/**
 * The results in words. Throws when Terset 1.5 is not the cheapest per correct answer on every
 * model, or when a paired test finds a significant accuracy difference.
 */
export function mixedRowsResultLines(file: MixedRowsAccuracyFile): readonly string[] {
  for (const model of file.models) {
    const cheapest = MIXED_ROWS_FORMATS.every((format) => costPerCorrect(model.scores['terset-1.5']) <= costPerCorrect(model.scores[format]));
    if (!cheapest) throw new Error(`Terset 1.5 does not cost the least per correct answer on ${model.id}`);
  }
  if (file.models.some(({ paired, paired15 }) => [...paired, ...paired15].some(({ pValue }) => pValue < SIGNIFICANT))) {
    throw new Error('A paired test found a significant difference, so the accuracy gaps are not just chance');
  }
  const scores = file.models.map((model) => {
    const parts = ROW_ORDER.map((format, index) => {
      const count = formatCount(model.scores[format].correct);
      return index === 0 ? `${TEXT_LABELS[format]} got ${count} of ${formatCount(file.questions)} right` : `${TEXT_LABELS[format]} ${count}`;
    });
    return `On ${name(model)}, ${listPhrase(parts)}.`;
  });
  const below = file.models.map((model) => {
    const current = model.scores['terset-1.5'].correct;
    const higher = ROW_ORDER.filter((format) => model.scores[format].correct > current).map((format) => TEXT_LABELS[format]);
    return higher.length === 0 ? `On ${name(model)}, no format scored above Terset 1.5.` : `On ${name(model)}, Terset 1.5 scored below ${listPhrase(higher)}.`;
  });
  const savings = file.models.map((model, index) => {
    const words = changeWords(costChange(model, 'terset-1.5'));
    return index === 0 ? `${words} than compact JSON on ${name(model)}` : `${words} on ${name(model)}`;
  });
  const toon = file.models.map((model, index) => {
    const words = changeWords(costChange(model, 'toon'));
    return index === 0 ? `${words} per correct answer than compact JSON on ${name(model)}` : `${words} on ${name(model)}`;
  });
  const models = file.models.length === 2 ? 'both models' : 'every model';
  return [
    ...scores,
    ...below,
    'The paired tests found no significant difference, so these gaps could be chance.',
    `Terset 1.5 cost the least per correct answer on ${models}. It cost ${listPhrase(savings)}.`,
    `TOON cost ${listPhrase(toon)}.`,
  ];
}

export function mixedRowsScoreRows(file: MixedRowsAccuracyFile): readonly (readonly string[])[] {
  return file.models.flatMap((model) => ROW_ORDER.map((format) => {
    const score = model.scores[format];
    return [
      name(model), LABELS[format],
      `${formatCount(score.correct)} of ${formatCount(file.questions)}`,
      formatCount(score.inputTokens),
      `$${costPerCorrect(score).toFixed(4)}`,
      format === 'json-compact' ? BASE_REFERENCE : changeCell(costChange(model, format)),
    ];
  }));
}

export interface MixedRowsLink {
  readonly label: string;
  readonly href: string;
}

export function mixedRowsLinks(file: MixedRowsAccuracyFile): readonly MixedRowsLink[] {
  const links = file.models.flatMap((model) => (['1.2', '1.3'] as const).flatMap((format) => {
    const { publishedPath, runId } = model.runs[format];
    const formats = format === '1.2' ? 'compact JSON, TOON and Terset 1.2 (older)' : 'Terset 1.3 (older)';
    const label = `${name(model)}, ${formats}`;
    return [
      { label: `${label} answers`, href: blob(`${publishedPath}/${runId}.json`) },
      { label: `${label} report`, href: blob(`${publishedPath}/${runId}.md`) },
    ];
  }));
  const shared = file.models[0]?.runs['1.5'];
  if (shared === undefined) throw new Error('Missing shared Terset 1.5 run');
  const path = `${shared.publishedPath}/${shared.runId}`;
  return [
    { label: 'Terset 1.5 answers for both models', href: blob(`${path}.json`) },
    { label: 'Terset 1.5 report for both models', href: blob(`${path}.md`) },
    ...links,
  ];
}

const markdownRow = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

/** The section for /benchmark.md, with the same facts in the same order as the page. */
export function mixedRowsMarkdown(file: MixedRowsAccuracyFile): readonly string[] {
  const table = [markdownRow(MIXED_ROWS_HEAD), markdownRow(MIXED_ROWS_HEAD.map(() => '---')), ...mixedRowsScoreRows(file).map(markdownRow)].join('\n');
  return [
    `## ${MIXED_ROWS_TITLE}`,
    ...mixedRowsResultLines(file),
    ...mixedRowsIntro(file),
    table,
    MIXED_ROWS_TABLE_NOTE,
    '### How it ran',
    mixedRowsMethod(file).map((line) => `- ${line}`).join('\n'),
    `Every answer and its score: ${mixedRowsLinks(file).map((link) => `[${link.label}](${link.href})`).join(', ')}.`,
  ];
}
