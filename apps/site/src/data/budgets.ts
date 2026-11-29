import { BUDGETS_FORMATS } from './accuracy-ids.ts';
import { formatCount } from './bench.ts';
import type { BudgetsAccuracyFile } from './budgets-accuracy.ts';
import { blob } from './workload.ts';

type ModelId = BudgetsAccuracyFile['models'][number]['id'];

const MODELS = { 'claude-opus-5-5': 'Opus 5.5', 'gpt-6.2-sol': 'Sol 6.2' } satisfies Record<ModelId, string>;
export const BUDGETS_ANCHOR = 'budgets';
export const BUDGETS_TITLE = 'Production budgets';
export const BUDGETS_HEAD = ['Model', 'Format', 'Correct', 'Input tokens', 'Output tokens', 'Total cost'] as const;

export function budgetsIntro(file: BudgetsAccuracyFile): readonly string[] {
  return [
    `The data contains ${formatCount(file.datasets.length)} invented production budgets. Each has categories, accounts and line items. Some have notes, fringe amounts or payment lists.`,
    `The ${formatCount(file.questions)} questions ask about fields, totals, counts, filters and order.`,
  ];
}

export function budgetsMethod(file: BudgetsAccuracyFile): readonly string[] {
  return [
    `Each model answered every question in each format, with the whole budget in the prompt. Terset ${file.tersetFormat} ran with and without its rules.`,
    `Code checked each answer against the frozen answer key. Every call had an output limit of ${formatCount(file.perCallMaxOutputTokens)} tokens.`,
    'The table uses tokens reported by the models and costs at list price. We paired Terset with rules against compact JSON and TOON by question.',
    `Offline counts use ${file.offlineTokenizer} and count each budget once. For TOON, we use the smaller count of comma and tab forms, with no rules. For Terset with rules, we add the token count of the rules.`,
  ];
}

export function budgetsResultLines(file: BudgetsAccuracyFile): readonly string[] {
  const allCorrect = file.models.flatMap(({ scores }) => BUDGETS_FORMATS.map((format) => scores[format].correct));
  const low = Math.min(...allCorrect);
  const high = Math.max(...allCorrect);
  if (high - low > 4 || file.models.some(({ paired }) => paired.some(({ pValue }) => pValue < 0.05))) {
    throw new Error('The budgets results no longer support the same accuracy within noise');
  }
  const range = low === high ? formatCount(high) : `${formatCount(low)} to ${formatCount(high)}`;
  const counts = file.offlineTokenTotals;
  return [
    `The formats had the same accuracy within noise. Scores were ${range} out of ${formatCount(file.questions)}.`,
    `Across all budgets, Terset used ${formatCount(counts['terset-rules'])} offline tokens with rules and ${formatCount(counts['terset-no-rules'])} without. TOON used ${formatCount(counts.toon)} and compact JSON used ${formatCount(counts['json-compact'])}.`,
  ];
}

export function budgetsScoreRows(file: BudgetsAccuracyFile): readonly (readonly string[])[] {
  const labels = {
    'json-compact': 'Compact JSON',
    toon: 'TOON',
    'terset-rules': `Terset ${file.tersetFormat} with rules`,
    'terset-no-rules': `Terset ${file.tersetFormat} without rules`,
  };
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

export function budgetsMarkdown(file: BudgetsAccuracyFile): readonly string[] {
  const table = [BUDGETS_HEAD, BUDGETS_HEAD.map(() => '---'), ...budgetsScoreRows(file)]
    .map((row) => `| ${row.join(' | ')} |`).join('\n');
  return [
    `## ${BUDGETS_TITLE}`,
    ...budgetsResultLines(file),
    ...budgetsIntro(file),
    table,
    '### How it ran',
    budgetsMethod(file).map((line) => `- ${line}`).join('\n'),
    budgetsLinks(file).map(({ label, href }) => `- [${label}](${href})`).join('\n'),
  ];
}
