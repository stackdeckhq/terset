import { BUDGETS_FORMATS } from './accuracy-ids.ts';
import { compareTokens, formatCount } from './bench.ts';
import type { BudgetsAccuracyFile } from './budgets-accuracy.ts';
import { blob } from './workload.ts';

type ModelId = BudgetsAccuracyFile['models'][number]['id'];

const MODELS = { 'claude-opus-5-5': 'Opus 5.5', 'gpt-6.2-sol': 'Sol 6.2' } satisfies Record<ModelId, string>;
export const BUDGETS_ANCHOR = 'budgets';
export const BUDGETS_TITLE = 'Production budgets';
export const BUDGETS_HEAD = ['Model', 'Format', 'Correct', 'Input tokens', 'Output tokens', 'Total cost'] as const;

export function budgetsMethod(file: BudgetsAccuracyFile): readonly string[] {
  return [
    `Each budget has categories, accounts and line items. The ${formatCount(file.questions)} questions ask about fields, totals, counts, filters and order.`,
    `Each model answered every question in each format, with the whole budget in the prompt. Terset ${file.tersetFormat} ran with and without its rules.`,
    `Code checked each answer against the frozen answer key. Output was capped at ${formatCount(file.perCallMaxOutputTokens)} tokens per call.`,
    'The table uses the tokens each model reported and list prices. Terset with rules was paired by question against compact JSON and TOON.',
  ];
}

type BudgetsFormat = (typeof BUDGETS_FORMATS)[number];

/** Terset first, as in every comparison on the site. */
const LEAD_ORDER = ['terset-rules', 'terset-no-rules', 'toon', 'json-compact'] as const satisfies readonly BudgetsFormat[];

function formatLabels(file: BudgetsAccuracyFile): Readonly<Record<BudgetsFormat, string>> {
  return {
    'json-compact': 'Compact JSON',
    toon: 'TOON',
    'terset-rules': `Terset ${file.tersetFormat} with rules`,
    'terset-no-rules': `Terset ${file.tersetFormat} without rules`,
  };
}

/**
 * "176 to 180 of 180". Throws when the scores stop supporting "the gaps could be chance":
 * a paired test finds a significant gap, or the scores spread more than 4 apart.
 */
export function budgetsScoreRange(file: BudgetsAccuracyFile): string {
  const allCorrect = file.models.flatMap(({ scores }) => BUDGETS_FORMATS.map((format) => scores[format].correct));
  const low = Math.min(...allCorrect);
  const high = Math.max(...allCorrect);
  if (high - low > 4 || file.models.some(({ paired }) => paired.some(({ pValue }) => pValue < 0.05))) {
    throw new Error('The budgets results no longer support "the gaps could be chance"');
  }
  const range = low === high ? formatCount(high) : `${formatCount(low)} to ${formatCount(high)}`;
  return `${range} of ${formatCount(file.questions)}`;
}

const lowerFirst = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** "27.3% fewer tokens than TOON and 37.6% fewer tokens than compact JSON", for Terset with its rules. */
export function budgetsSaving(file: BudgetsAccuracyFile): string {
  const counts = file.offlineTokenTotals;
  const rules = counts['terset-rules'];
  return `${lowerFirst(compareTokens(rules, counts.toon, 'TOON'))} and ${lowerFirst(compareTokens(rules, counts['json-compact'], 'compact JSON'))}`;
}

/**
 * "Counted offline on 6 invented budgets, Terset 1.5 with its rules had", the lead for the offline saving.
 * These totals come from the offline tokenizer, not from the runs, so they are counted, never sent.
 */
export function budgetsCountedLead(file: BudgetsAccuracyFile): string {
  return `Counted offline on ${formatCount(file.datasets.length)} invented budgets, Terset ${file.tersetFormat} with its rules had`;
}

/** "On 6 invented budgets, every format scored 176 to 180 of 180 on both models. The gaps could be chance." */
export function budgetsScoreLine(file: BudgetsAccuracyFile): string {
  const models = file.models.length === 2 ? 'both models' : 'every model';
  return `On ${formatCount(file.datasets.length)} invented budgets, every format scored ${budgetsScoreRange(file)} on ${models}. The gaps could be chance.`;
}

/** The budgets result in short lines, for the home page and the README: the scores first, then the tokens. */
export function budgetsHomeLine(file: BudgetsAccuracyFile): string {
  const counts = file.offlineTokenTotals;
  const saving = lowerFirst(compareTokens(counts['terset-rules'], counts.toon, 'TOON'));
  return `${budgetsScoreLine(file)} Counted offline, Terset ${file.tersetFormat} with its rules had ${saving}.`;
}

/** What the models reported for Terset with rules against TOON: "26.8% fewer tokens than TOON on Opus 5.5 and ...". */
function budgetsSentSaving(file: BudgetsAccuracyFile): string {
  return file.models
    .map(({ id, scores }) => `${lowerFirst(compareTokens(scores['terset-rules'].inputTokens, scores.toon.inputTokens, 'TOON'))} on ${MODELS[id]}`)
    .join(' and ');
}

/** The result in three lines: the offline saving, the saving the models reported, then the scores. */
export function budgetsResultLines(file: BudgetsAccuracyFile): readonly string[] {
  return [
    `${budgetsCountedLead(file)} ${budgetsSaving(file)}.`,
    `Sent to the models, it had ${budgetsSentSaving(file)}, by the input tokens each model reported.`,
    `Scores were ${budgetsScoreRange(file)}, with rules and without. The gaps could be chance.`,
  ];
}

export interface BudgetsBar {
  readonly format: BudgetsFormat;
  readonly label: string;
  readonly total: number;
  /** The bar length: this total over the largest total. */
  readonly fraction: number;
  readonly terset: boolean;
  /** True for the smallest total. */
  readonly min: boolean;
}

const BAR_LABELS: Readonly<Record<BudgetsFormat, string>> = {
  'terset-rules': 'Terset, rules',
  'terset-no-rules': 'Terset, no rules',
  toon: 'TOON best',
  'json-compact': 'Compact JSON',
};

/** Offline tokens over every budget, one bar per format, Terset first. */
export function budgetsTokenBars(file: BudgetsAccuracyFile): readonly BudgetsBar[] {
  const counts = file.offlineTokenTotals;
  const values = LEAD_ORDER.map((format) => counts[format]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  return LEAD_ORDER.map((format) => ({
    format, label: BAR_LABELS[format], total: counts[format], fraction: counts[format] / max,
    terset: format.startsWith('terset'), min: counts[format] === min,
  }));
}

/** What the bars count, in one line. It is also the offline count method. */
export function budgetsBarsNote(file: BudgetsAccuracyFile): string {
  return `${file.offlineTokenizer} tokens, each of ${formatCount(file.datasets.length)} invented budgets counted once. TOON best is its smaller form, comma or tab, with no rules. Terset with rules counts the rules.`;
}

/** Every model and format, with the tokens the models reported and the cost. */
export function budgetsScoreRows(file: BudgetsAccuracyFile): readonly (readonly string[])[] {
  const labels = formatLabels(file);
  return file.models.flatMap(({ id, scores }) => BUDGETS_FORMATS.map((format) => {
    const score = scores[format];
    return [
      MODELS[id], labels[format], `${formatCount(score.correct)} of ${formatCount(file.questions)}`,
      formatCount(score.inputTokens), formatCount(score.outputTokens), `$${score.totalCost.toFixed(4)}`,
    ];
  }));
}

export function budgetsLinks(file: BudgetsAccuracyFile) {
  const { withRules, withoutRules } = file.publishedRuns;
  return [
    { run: withRules, label: `Compact JSON, TOON and Terset ${file.tersetFormat} with rules` },
    { run: withoutRules, label: `Terset ${file.tersetFormat} without rules` },
  ].flatMap(({ run, label }) => [
    { label: `${label} answers`, href: blob(`${run.publishedPath}/${run.runId}.json`) },
    { label: `${label} report`, href: blob(`${run.publishedPath}/${run.runId}.md`) },
  ]);
}

const markdownTable = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');

export function budgetsMarkdown(file: BudgetsAccuracyFile): readonly string[] {
  return [
    `## ${BUDGETS_TITLE}`,
    ...budgetsResultLines(file),
    markdownTable(['Format', 'Offline tokens'], budgetsTokenBars(file).map(({ label, total }) => [label, formatCount(total)])),
    budgetsBarsNote(file),
    '### Scores, tokens and cost by model',
    markdownTable(BUDGETS_HEAD, budgetsScoreRows(file)),
    '### How it ran',
    budgetsMethod(file).map((line) => `- ${line}`).join('\n'),
    budgetsLinks(file).map(({ label, href }) => `- [${label}](${href})`).join('\n'),
  ];
}
