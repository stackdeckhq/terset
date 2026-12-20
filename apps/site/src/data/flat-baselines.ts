// Copy and table rows for the flat-table CSV and Markdown baseline comparison on /benchmark and /benchmark.md.
import raw from './flat-baselines-results.json' with { type: 'json' };
import type { FlatBaselineFormat, FlatBaselinePaired, FlatBaselinesFile } from './flat-baselines-schema.ts';
import { TERSET_REFERENCE, percent } from './accuracy.ts';
import { formatCount } from './bench.ts';
import { REPO_URL } from './site.ts';

export const FLAT_BASELINES = raw as FlatBaselinesFile;

export const FLAT_BASELINES_TITLE = 'Flat-table baselines: CSV and Markdown';

export const FLAT_BASELINES_LABELS: Readonly<Record<FlatBaselineFormat, string>> = {
  terset: 'Terset',
  csv: 'RFC 4180 CSV',
  toon: 'TOON',
  'markdown-table': 'Markdown table',
  'json-compact': 'Compact JSON',
  'json-pretty': 'Pretty JSON',
};

export const FLAT_BASELINES_HEAD = ['Format', 'Correct', 'Accuracy', '95% interval', 'Input tokens', 'Output tokens', 'Terset uses fewer input tokens by'] as const;

export function flatBaselinesIntro(file: FlatBaselinesFile): string {
  return `${file.model.name} also answered the ${formatCount(file.questions)} questions from three selected flat data sets (flat tables, analytics and GitHub repos) in plain RFC 4180 CSV and standard Markdown tables, using the same ${file.model.reasoningEffort} reasoning effort and zero tool calls. Nested, damaged and structural-validation data sets are excluded because plain CSV and Markdown tables target flat, undamaged tables without custom nested rules.`;
}

function tokenSavingCell(tokens: number, tersetTokens: number): string {
  const saving = 1 - tersetTokens / tokens;
  if (Math.round(saving * 1000) === 0) return '0.0%';
  return saving > 0 ? percent(saving) : `Uses ${percent(-saving)} more`;
}

export function flatBaselinesRows(file: FlatBaselinesFile): readonly (readonly string[])[] {
  const terset = file.rows.find((row) => row.format === 'terset');
  if (!terset) throw new Error('Flat baselines file has no Terset row');
  return file.rows.map((row) => [
    FLAT_BASELINES_LABELS[row.format],
    `${formatCount(row.correct)} of ${formatCount(row.total)}`,
    percent(row.correct / row.total),
    `${percent(row.low)} to ${percent(row.high)}`,
    formatCount(row.inputTokens),
    formatCount(row.outputTokens),
    row.format === 'terset' ? TERSET_REFERENCE : tokenSavingCell(row.inputTokens, terset.inputTokens),
  ]);
}

function pairSentence(pair: FlatBaselinePaired): string {
  const label = FLAT_BASELINES_LABELS[pair.comparisonFormat];
  const p = pair.pValue < 0.0001 ? '< 0.0001' : `= ${String(Number(pair.pValue.toFixed(4)))}`;
  const unit = pair.tersetOnlyWins === 1 ? 'question' : 'questions';
  return `Against ${label}, only Terset was right on ${formatCount(pair.tersetOnlyWins)} ${unit} and only ${label} on ${formatCount(pair.otherOnlyWins)} (exact two-sided McNemar p ${p}, unadjusted).`;
}

export function flatBaselinesLines(file: FlatBaselinesFile): readonly string[] {
  const terset = file.rows.find((row) => row.format === 'terset');
  const csv = file.rows.find((row) => row.format === 'csv');
  const md = file.rows.find((row) => row.format === 'markdown-table');
  if (!terset || !csv || !md) throw new Error('Flat baselines file missing Terset, CSV or Markdown row');
  return [
    `On these ${formatCount(file.questions)} flat-table questions, Terset ${file.tersetFormat} used ${percent(1 - terset.inputTokens / csv.inputTokens)} fewer o200k_base input tokens than RFC 4180 CSV and ${percent(1 - terset.inputTokens / md.inputTokens)} fewer than Markdown tables, primers and no-tools instruction included.`,
    ...file.paired.map(pairSentence),
    'Markdown tables use the conventional spaced pipe style (`| a | b |`); tighter unspaced pipes (`|a|b|`) would use fewer tokens. Both runs are published in full.',
  ];
}

export function flatBaselinesLinks(file: FlatBaselinesFile): string {
  const links = file.publishedRuns.map((run) => `[${run.runId}](${REPO_URL}/blob/main/${run.publishedPath}/${run.runId}.md)`);
  return `Published runs: ${links.join(' and ')}.`;
}

export function flatBaselinesMarkdown(file: FlatBaselinesFile): readonly string[] {
  const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  const table = [row(FLAT_BASELINES_HEAD), row(FLAT_BASELINES_HEAD.map(() => '---')), ...flatBaselinesRows(file).map(row)].join('\n');
  return [
    `### ${FLAT_BASELINES_TITLE}`,
    flatBaselinesIntro(file),
    table,
    flatBaselinesLines(file).map((line) => `- ${line}`).join('\n'),
    flatBaselinesLinks(file),
  ];
}
