// Answer accuracy from the one published benchmark run of each model: the tables, the
// summary and the method, for /benchmark, /benchmark.md, the home page and the READMEs.
// Every figure comes from accuracy-results.json, which `pnpm accuracy` writes.
// The copy is kept short: the tables carry the detail. It states only what the data supports. Each claim is checked against
// the data when it is built, and a claim the data no longer supports throws
// instead of printing.
import raw from './accuracy-results.json' with { type: 'json' };
import type { AccuracyFile, AccuracyFormat, AccuracyKind, AccuracyKindId, AccuracyModel, AccuracyRow } from './accuracy-schema.ts';
import type { FormatVersion } from '../lib/format.ts';
import { formatCount } from './bench.ts';
import { REPO_URL, SITE_URL } from './site.ts';
import { DEFAULT_FORMAT, earlierRunsTag } from './versions.ts';
import { LAST_LINE_README_NOTE, hasLastLineScores } from './accuracy-last-line.ts';
import { formatAccuracyComparison, formatHolmNote, formatPackedDataLine, formatReasoningEffortLine, hasSharedKindTokens, pairedLine } from './accuracy-paired.ts';

export { hasSharedKindTokens as sharedKindTokens, pairedLine };

export type { AccuracyFile, AccuracyModel, AccuracyRow };

/** Typed without zod, so the browser skips it. data-check.ts proves it against AccuracyFileSchema. */
export const ACCURACY = raw as AccuracyFile;

/** The format these runs encoded with, as every run file records it. */
export const ACCURACY_TERSET_FORMAT: FormatVersion = ACCURACY.tersetFormat;

/** The tag on the accuracy headings: null while the runs use the default format, else "Earlier runs, Terset 1.x". */
export function accuracyTag(file: AccuracyFile): string | null {
  return file.tersetFormat === DEFAULT_FORMAT ? null : earlierRunsTag(file.tersetFormat);
}

export const FORMAT_LABELS: Readonly<Record<AccuracyFormat, string>> = {
  terset: 'Terset',
  'json-compact': 'Compact JSON',
  'json-pretty': 'Pretty JSON',
  toon: 'TOON',
};

/** Says what the two JSON rows mean, under the tables on the page, in /benchmark.md and in the READMEs. */
export const ACCURACY_FORMAT_NOTE = 'Pretty JSON is indented with 2 spaces. Compact JSON has no spaces or line breaks.';

export const ACCURACY_TABLE_HEAD = ['Format', 'Correct', 'Accuracy', '95% interval', 'Input tokens', 'Cost', 'Terset costs less by'] as const;

/**
 * The Terset cell in the cost column, which every other row is set against. A plain hyphen,
 * so the page, /benchmark.md and the READMEs (which carry no en or em dash) show the same cell.
 */
export const TERSET_REFERENCE = '-';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const;

/** Small counts as words, larger ones as figures. */
export function countWord(value: number): string {
  return WORDS[value] ?? formatCount(value);
}

export function percent(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

export function usd(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function formatRow(model: AccuracyModel, format: AccuracyFormat): AccuracyRow {
  const row = model.rows.find((item) => item.format === format);
  if (row === undefined) throw new Error(`${model.name} has no ${format} row`);
  return row;
}

/**
 * The share of a format's total cost that Terset saves, from the unrounded costs: 1 − terset / other.
 * The same base as the cost card, so the table and the card give one number.
 */
export function tersetCostSaving(cost: number, tersetCost: number): number {
  return 1 - tersetCost / cost;
}

/**
 * The "Terset costs less by" cell, one decimal: "29.8%" when Terset is cheaper,
 * "Costs 5.0% more" when the format is cheaper, "0.0%" for a tie.
 */
export function costLessCell(cost: number, tersetCost: number): string {
  const saving = tersetCostSaving(cost, tersetCost);
  if (Math.round(saving * 1000) === 0) return '0.0%';
  return saving > 0 ? percent(saving) : `Costs ${percent(-saving)} more`;
}

/** A zero subscription rate means the API price was not recorded. */
export function hasListPrice(model: AccuracyModel): boolean {
  return model.inputPerMillion > 0 && model.outputPerMillion > 0;
}

/** The table cells for one model, Terset first. */
export function accuracyTableRows(model: AccuracyModel): readonly (readonly string[])[] {
  const priced = hasListPrice(model);
  const terset = formatRow(model, 'terset');
  return model.rows.map((row) => [
    FORMAT_LABELS[row.format],
    `${formatCount(row.correct)} of ${formatCount(row.total)}`,
    percent(row.correct / row.total),
    `${percent(row.low)} to ${percent(row.high)}`,
    formatCount(row.inputTokens),
    priced ? usd(row.totalCost) : 'n/a',
    !priced ? 'n/a' : row.format === 'terset' ? TERSET_REFERENCE : costLessCell(row.totalCost, terset.totalCost),
  ]);
}

/**
 * The note on runs under the tables and in the READMEs: one run per model, and when.
 * Throws unless each model has exactly one published run.
 */
export function accuracyRunsNote(file: AccuracyFile): string {
  const note = file.models.length === 1
    ? `${onlyModel(file).name} ran once, with every format, on ${runDates(file)}. The table shows that one run.`
    : `The comparison shows one complete four-format run per model. Scores can vary between runs. Run dates: ${runDates(file)}.`;
  assertClaim(file.publishedRuns.length === file.models.length && file.models.every((model) => file.publishedRuns.filter((run) => run.model === model.id).length === 1), note);
  return note;
}

/** Runs note with reasoning effort and Holm adjustment, shared by /benchmark, /benchmark.md and READMEs. */
export function accuracyRunsFooter(file: AccuracyFile): string {
  return [accuracyRunsNote(file), reasoningEffortLine(file), holmNote(file)].filter(Boolean).join(' ');
}

export const ACCURACY_RUNS_HEAD = ['Run', 'Date', 'Model', 'Failed or interrupted attempts'] as const;

/** One row per published run, in model order: its date, its model and how many attempts failed and were retried. */
export function publishedRunsRows(file: AccuracyFile): readonly (readonly string[])[] {
  return file.publishedRuns.map((run) => {
    const model = file.models.find((item) => item.id === run.model);
    if (model === undefined) throw new Error(`No model ${run.model} in the accuracy data`);
    return [run.runId, run.runOn, model.name, run.failedRequests === 0 ? '0' : `${formatCount(run.failedRequests)}, retried`];
  });
}

/** The published runs table in Markdown, for /benchmark.md. */
export function publishedRunsMarkdownTable(file: AccuracyFile): string {
  return [markdownRow(ACCURACY_RUNS_HEAD), markdownRow(ACCURACY_RUNS_HEAD.map(() => '---')), ...publishedRunsRows(file).map(markdownRow)].join('\n');
}

/** The line under the published runs table. */
export function publishedRunsNote(file: AccuracyFile): string {
  return file.models.length === 1 ? 'The one run behind the table.' : 'The one run behind each model\'s table.';
}

const ACCURACY_FORMAT_COUNT = Object.keys(FORMAT_LABELS).length;

/** How a signed change cell is marked: a saving in the accent tone, a loss plain and muted, or not at all. */
export type SignMark = 'is-less' | 'is-more' | null;

/** The mark for a signed change cell: "−25.0%" is a saving, "+26.4%" a loss, anything else plain. */
export function signMark(cell: string): SignMark {
  return cell.startsWith('−') ? 'is-less' : cell.startsWith('+') ? 'is-more' : null;
}

/**
 * How a "Terset costs less by" cell is marked, from the costs. A saving is a Terset win,
 * in the accent tone. A format cheaper than Terset is plain and muted. A tie is not marked.
 */
export type OverTersetMark = 'terset-cheaper' | 'terset-pricier' | null;

export function overTersetMark(cost: number, tersetCost: number): OverTersetMark {
  const saving = tersetCostSaving(cost, tersetCost);
  if (Math.round(saving * 1000) === 0) return null;
  return saving > 0 ? 'terset-cheaper' : 'terset-pricier';
}

/** Any mark a per-model table cell can carry. */
export type CellMark = SignMark | OverTersetMark;

/**
 * The marks for one model's table, in the same shape as accuracyTableRows without the format name.
 * The lowest input tokens and the lowest cost are marked as savings, ties included.
 * The last column is marked by whether Terset is cheaper. Correct, accuracy and the interval are never marked.
 */
export function accuracyTableMarks(model: AccuracyModel): readonly (readonly CellMark[])[] {
  const fewestTokens = Math.min(...model.rows.map((row) => row.inputTokens));
  const lowestCost = Math.min(...model.rows.map((row) => row.totalCost));
  const terset = formatRow(model, 'terset');
  return model.rows.map((row) => [
    null,
    null,
    null,
    row.inputTokens === fewestTokens ? 'is-less' : null,
    hasListPrice(model) && row.totalCost === lowestCost ? 'is-less' : null,
    !hasListPrice(model) || row.format === 'terset' ? null : overTersetMark(row.totalCost, terset.totalCost),
  ]);
}

/** True when every format's interval overlaps every other format's. */
export function intervalsOverlap(model: AccuracyModel): boolean {
  return Math.max(...model.rows.map((row) => row.low)) <= Math.min(...model.rows.map((row) => row.high));
}

function assertClaim(holds: boolean, claim: string): void {
  if (!holds) throw new Error(`The accuracy copy says "${claim}", and the data no longer supports it`);
}

/** The one model in the file. Throws when there are more. */
function onlyModel(file: AccuracyFile): AccuracyModel {
  const [model] = file.models;
  if (model === undefined || file.models.length !== 1) throw new Error('Expected exactly one model in the accuracy data');
  return model;
}

/** 'named' says a lone model's name; 'unnamed' says "the model", for pages that name no model. */
export type ModelNaming = 'named' | 'unnamed';

/** "GPT 6.2 Sol" (or "the model"), "both models" or "all three models". */
export function modelsPhrase(file: AccuracyFile, naming: ModelNaming = 'named'): string {
  if (file.models.length === 1) return naming === 'named' ? onlyModel(file).name : 'the model';
  return file.models.length === 2 ? 'both models' : `all ${countWord(file.models.length)} models`;
}

/** Who answered: the model's name (or "The model") when there is one, else "Each model". */
export function answeredBy(file: AccuracyFile, naming: ModelNaming = 'named'): string {
  if (file.models.length !== 1) return 'Each model';
  return naming === 'named' ? onlyModel(file).name : 'The model';
}

/** The sentence that opens the accuracy section. */
export function accuracyIntro(file: AccuracyFile, naming: ModelNaming = 'named'): string {
  const runs = file.models.length === 1 ? 'This run' : 'These runs';
  return `${answeredBy(file, naming)} answered the same ${formatCount(file.questions)} questions about the same data, sent in each of four formats. ${runs} used Terset ${file.tersetFormat}.`;
}

/**
 * Where the earlier runs of the same questions are, grouped by Terset format with a link to each
 * run's report. Null when there is none.
 */
export function accuracyEarlierRunsLine(file: AccuracyFile): string | null {
  if (file.earlierRuns.length === 0) return null;
  const formats: AccuracyFile['earlierRuns'][number]['tersetFormat'][] = [];
  for (const run of file.earlierRuns) {
    if (!formats.includes(run.tersetFormat)) formats.push(run.tersetFormat);
  }
  return formats.map((format) => {
    const runs = file.earlierRuns.filter((run) => run.tersetFormat === format);
    const models = listPhrase(runs.map((run) => run.modelName));
    const links = listPhrase(runs.map((run) => `[${run.runId}](${REPO_URL}/blob/main/${run.publishedPath}/${run.runId}.md)`));
    return `Earlier runs of the same questions used Terset ${format} on ${models}. Their answers: ${links}.`;
  }).join(' ');
}

/**
 * Archived runs of the current format superseded by another reasoning effort, grouped by effort.
 * Null when there is none.
 */
export function accuracyEarlierEffortLine(file: AccuracyFile): string | null {
  const archived = file.earlierEffortRuns ?? [];
  if (archived.length === 0) return null;
  const efforts: string[] = [];
  for (const run of archived) {
    if (!efforts.includes(run.reasoningEffort)) efforts.push(run.reasoningEffort);
  }
  return efforts.map((effort) => {
    const runs = archived.filter((run) => run.reasoningEffort === effort);
    const models = listPhrase(runs.map((run) => run.modelName));
    const links = listPhrase(runs.map((run) => `[${run.runId}](${REPO_URL}/blob/main/${run.publishedPath}/${run.runId}.md)`));
    return `Earlier Terset ${file.tersetFormat} runs at ${effort} reasoning effort on ${models} stay archived: ${links}.`;
  }).join(' ');
}

/** The result in two lines under the tables. Each claim is checked against the data; the overlap line checks its own. */
export function accuracySummary(file: AccuracyFile): readonly string[] {
  const priced = file.models.filter(hasListPrice);
  if (!priced.length) return [accuracyOverlapLine(file)];
  assertClaim(priced.every((model) => formatRow(model, 'terset').totalCost < formatRow(model, 'json-compact').totalCost), 'Terset cost less than compact JSON');
  const savings = priced.map((model) => {
    const share = tersetCostSaving(formatRow(model, 'json-compact').totalCost, formatRow(model, 'terset').totalCost);
    return `${percent(share)} less on ${model.name}`;
  });
  return [accuracyOverlapLine(file), `Against compact JSON, Terset cost ${savings.join(' and ')}.`];
}

/**
 * Marginal Wilson intervals describe each score. They do not test paired differences.
 * Reports exact overlap vs non-overlap per model without claiming overlap where intervals separate.
 */
export function accuracyRangesOverlap(file: AccuracyFile, naming: ModelNaming = 'named'): string {
  const overlapping = file.models.filter(intervalsOverlap);
  const separate = file.models.filter((model) => !intervalsOverlap(model));
  if (separate.length === 0) return `The 95% accuracy ranges of all ${countWord(ACCURACY_FORMAT_COUNT)} formats overlap on ${modelsPhrase(file, naming)}.`;
  if (overlapping.length === 0) return `The 95% accuracy ranges of the ${countWord(ACCURACY_FORMAT_COUNT)} formats do not all overlap on ${modelsPhrase(file, naming)}.`;
  const scope = `${countWord(overlapping.length)} of ${countWord(file.models.length)} models`;
  if (naming === 'unnamed') {
    return `The 95% accuracy ranges of all ${countWord(ACCURACY_FORMAT_COUNT)} formats overlap on ${scope} and do not all overlap on ${countWord(separate.length)}.`;
  }
  return `The 95% accuracy ranges of all ${countWord(ACCURACY_FORMAT_COUNT)} formats overlap on ${scope} (${listPhrase(overlapping.map(shortModelName))}) and do not all overlap on ${countWord(separate.length)} (${listPhrase(separate.map(shortModelName))}).`;
}

/** The overlap sentence and what it does not prove: under the big numbers on /benchmark, and the first result line. */
export function accuracyOverlapLine(file: AccuracyFile, naming: ModelNaming = 'named'): string {
  const base = accuracyRangesOverlap(file, naming);
  return file.models.some(intervalsOverlap) ? `${base} That does not prove the formats are equally accurate.` : base;
}

/** Only report a shared percentage when every model has the same rounded saving. */
export function sharedSaving(file: AccuracyFile): string | null {
  const savings = new Set(file.models.map((model) => percent(1 - formatRow(model, 'terset').inputTokens / formatRow(model, 'json-compact').inputTokens)));
  return savings.size === 1 ? [...savings][0] ?? null : null;
}

export const accuracyComparison = (file: AccuracyFile): string => formatAccuracyComparison(file, { listPhrase, shortModelName });
export const packedDataLine = (file: AccuracyFile): string | null => formatPackedDataLine(file, { shortModelName, kindLabels: KIND_LABELS, kindModel });
export const reasoningEffortLine = (file: AccuracyFile): string | null => formatReasoningEffortLine(file, { countWord, listPhrase, shortModelName });
export const holmNote = (file: AccuracyFile): string | null => formatHolmNote(file, countWord);

export function tokenSavingLine(file: AccuracyFile): string {
  assertClaim(file.models.every((model) => formatRow(model, 'terset').inputTokens < formatRow(model, 'json-compact').inputTokens), 'Terset used fewer input tokens than compact JSON');
  const scope = file.models.length === 1 ? `with ${onlyModel(file).name}` : `and ${countWord(file.models.length)} models`;
  const saving = sharedSaving(file);
  return `On ${formatCount(file.questions)} questions ${scope}, Terset ${file.tersetFormat} used ${saving ? saving + ' ' : ''}fewer input tokens than compact JSON.`;
}

export function accuracyHomeLine(file: AccuracyFile): string {
  return `${tokenSavingLine(file)} ${accuracyRangesOverlap(file)}`;
}

/** How each kind of data is named: in the table, and inside a sentence. */
export const KIND_LABELS: Readonly<Record<AccuracyKindId, { readonly label: string; readonly phrase: string }>> = {
  tabular: { label: 'Flat tables', phrase: 'flat tables' },
  analytics: { label: 'Analytics', phrase: 'analytics' },
  github: { label: 'GitHub repos', phrase: 'GitHub repos' },
  'event-logs': { label: 'Event logs', phrase: 'event logs' },
  nested: { label: 'Nested orders', phrase: 'nested orders' },
  'nested-group': { label: 'Nested groups', phrase: 'nested groups' },
  keyed: { label: 'Keyed objects', phrase: 'keyed objects' },
  'nested-config': { label: 'Nested config', phrase: 'nested config' },
  'structure-control': { label: 'Structure: control', phrase: 'the control structure check' },
  'structure-truncated': { label: 'Structure: truncated', phrase: 'the truncated structure check' },
  'structure-extra-rows': { label: 'Structure: extra rows', phrase: 'the extra rows structure check' },
  'structure-width-mismatch': { label: 'Structure: width mismatch', phrase: 'the width mismatch structure check' },
  'structure-missing-fields': { label: 'Structure: missing fields', phrase: 'the missing fields structure check' },
};

/** Short model names for the column heads of the kind table, where the full names are too wide. */
const SHORT_MODEL_NAMES: Readonly<Record<string, string>> = {
  'claude-opus-5-5': 'Opus',
  'claude-sonnet-5-5': 'Sonnet',
  'claude-haiku-5-5': 'Haiku',
  'gpt-6.2-sol': 'Sol',
  'gemini-helium': 'Helium',
  'gpt-6.1-terra': 'Terra',
  'gpt-6-luna': 'Luna',
};

export function shortModelName(model: AccuracyModel): string {
  return SHORT_MODEL_NAMES[model.id] ?? model.name;
}

/** The formats Terset is set against in the kind table, in column order. */
export const KIND_BASES = ['json-compact', 'toon'] as const satisfies readonly AccuracyFormat[];

/** The column group head for each base. */
export const KIND_BASE_LABELS: Readonly<Record<(typeof KIND_BASES)[number], string>> = {
  'json-compact': 'vs compact JSON',
  toon: 'vs TOON',
};

export const ACCURACY_KIND_NOTE = 'Input tokens, primers included, counted the same way as the tables. Minus means Terset used fewer tokens.';

/** Terset input tokens against a base, as a whole percent: "−40%", "+61%" or "0%". */
export function wholePct(value: number, base: number): string {
  const change = Math.round((value / base - 1) * 100);
  return change === 0 ? '0%' : `${change > 0 ? '+' : '−'}${String(Math.abs(change))}%`;
}

function kindModel(item: AccuracyKind, model: AccuracyModel): AccuracyKind['models'][number] {
  const found = item.models.find((entry) => entry.id === model.id);
  if (found === undefined) throw new Error(`${model.name} has no tokens for ${item.kind}`);
  return found;
}

/** The kind table's columns after Data and Questions: one per base when every model shares o200k_base counts, else per base and model. */
export function kindColumns(file: AccuracyFile): readonly { readonly base: (typeof KIND_BASES)[number]; readonly model: AccuracyModel }[] {
  const models = hasSharedKindTokens(file) ? file.models.slice(0, 1) : file.models;
  return KIND_BASES.flatMap((base) => models.map((model) => ({ base, model })));
}

/** One row per kind of data: label, questions, then Terset against each base for each model. */
export function kindTableRows(file: AccuracyFile): readonly (readonly string[])[] {
  return file.kinds.map((item) => [
    KIND_LABELS[item.kind].label,
    formatCount(item.questions),
    ...kindColumns(file).map(({ base, model }) => {
      const tokens = kindModel(item, model).inputTokens;
      return wholePct(tokens.terset, tokens[base]);
    }),
  ]);
}

/** Flat column heads for the Markdown kind table, where cells cannot span. */
export function kindMarkdownHead(file: AccuracyFile): readonly string[] {
  if (hasSharedKindTokens(file)) return ['Data', 'Questions', ...KIND_BASES.map((base) => `${KIND_BASE_LABELS[base]} (o200k_base)`)];
  return ['Data', 'Questions', ...kindColumns(file).map(({ base, model }) => `${KIND_BASE_LABELS[base]}, ${shortModelName(model)}`)];
}

export function kindMarkdownTable(file: AccuracyFile): string {
  const head = kindMarkdownHead(file);
  return [markdownRow(head), markdownRow(head.map(() => '---')), ...kindTableRows(file).map(markdownRow)].join('\n');
}

function listPhrase(items: readonly string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;
}

/**
 * The kinds of data where TOON used fewer input tokens than Terset on every model,
 * largest gap first, as one sentence. Null when there is no such kind.
 */
export function accuracyKindLine(file: AccuracyFile): string | null {
  const losses = file.kinds
    .map((item) => {
      const ratios = file.models.map((model) => {
        const tokens = kindModel(item, model).inputTokens;
        return tokens.terset / tokens.toon;
      });
      return { item, ratios };
    })
    .filter(({ ratios }) => ratios.every((ratio) => ratio > 1))
    .sort((a, b) => Math.min(...b.ratios) - Math.min(...a.ratios));
  if (losses.length === 0) return null;
  return `TOON used fewer tokens than Terset on ${listPhrase(losses.map(({ item }) => KIND_LABELS[item.kind].phrase))}.`;
}

/** The lines under the tables on /benchmark and in /benchmark.md: the result, then where TOON used fewer tokens. */
export function accuracyLines(file: AccuracyFile): readonly string[] {
  const kindLine = accuracyKindLine(file);
  return [...accuracySummary(file), ...(kindLine === null ? [] : [kindLine])];
}

/** One link per published folder, named by its run date. Runs from one day share a folder. */
function publishedLinks(file: AccuracyFile): string {
  const folders = new Map(file.publishedRuns.map((run) => [run.publishedPath, run.runOn]));
  return listPhrase([...folders].map(([path, runOn]) => `[${runOn}](${REPO_URL}/tree/main/${path})`));
}

/** The dates of every published run, oldest first, each once. */
function runDates(file: AccuracyFile): string {
  return listPhrase([...new Set(file.publishedRuns.map((run) => run.runOn))].sort());
}

/** Small counts as capitalized words, to open a sentence. */
function sentenceCount(value: number): string {
  const word = countWord(value);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

/**
 * Whether any request in the tables failed, and what happened to it. A request can fail
 * more than once before it is answered, so the line counts failed attempts.
 */
export function failedCallsLine(file: AccuracyFile): string {
  if (file.failedCalls === 0) return 'No retries were needed.';
  if (file.failedCalls === 1) return 'One failed or interrupted attempt was retried and remains in the run file.';
  return `${sentenceCount(file.failedCalls)} failed or interrupted attempts were retried. Each stays in its run file.`;
}

type TokenSource = AccuracyModel['inputTokensFrom'];

export function tokenSource(file: AccuracyFile): TokenSource | 'mixed' {
  const first = file.models[0];
  if (!first) throw new Error('No accuracy models');
  return file.models.every((model) => model.inputTokensFrom === first.inputTokensFrom) ? first.inputTokensFrom : 'mixed';
}

/** How the input and output tokens were counted, for each way a run can count them. */
export const INPUT_TOKENS_LINES: Readonly<Record<TokenSource, string>> = {
  'model-report': 'Input tokens are as each model reported them.',
  o200k_base: 'Input tokens are exact o200k_base counts of the submitted prompt, without the CLI harness context. Output tokens are as Codex reported them.',
};

/** How the tokens in the tables were counted. */
export function inputTokensLine(file: AccuracyFile): string {
  const source = tokenSource(file);
  if (source === 'mixed') return 'API runs use model-reported input tokens. CLI runs count the submitted prompt with o200k_base, excluding harness context.';
  if (source === 'o200k_base' && file.models.some((model) => model.via !== 'codex')) {
    return 'Input tokens are exact o200k_base counts of the submitted prompt, without the CLI harness context.';
  }
  return INPUT_TOKENS_LINES[source];
}

/** How the answers were asked for and scored. */
export function answeringLine(file: AccuracyFile): string {
  const source = tokenSource(file);
  if (source === 'mixed') return 'API and subscription CLI answers used fixed scoring rules with no model judge. CLI runs recorded zero tool invocations.';
  if (source === 'o200k_base' && file.models.some((model) => model.via !== 'codex')) {
    return 'Answers ran through subscription CLIs with zero tool invocations, scored by fixed rules with no model judge.';
  }
  return source === 'o200k_base'
    ? 'Answers ran through the Codex CLI subscription with zero tool invocations, scored by fixed rules with no model judge.'
    : 'Temperature 0 where the model accepts it, scored by fixed rules with no model judge.';
}

/** How cost is made, in one sentence. */
export function costLine(file: AccuracyFile): string {
  const priced = file.models.filter(hasListPrice);
  if (!priced.length) return 'No API list prices were recorded.';
  const reads = listPhrase([...new Set(priced.map((model) => model.priceReadOn))]);
  return `Cost is at public API list price: input and output tokens times list prices read on ${reads}.`;
}

/**
 * How the run was made, in at most six short lines, the last on earlier runs. Inline Markdown: code
 * spans and links. 'without-earlier' drops that last line for docs that show only the default format.
 */
export function accuracyMethod(file: AccuracyFile, earlierRuns: 'with-earlier' | 'without-earlier' = 'with-earlier'): readonly string[] {
  const earlier = earlierRuns === 'with-earlier' ? accuracyEarlierRunsLine(file) : null;
  const earlierEffort = accuracyEarlierEffortLine(file);
  const one = file.publishedRuns.length === 1;
  return [
    `${one ? 'The main four-format table uses' : 'The main four-format tables use'} ${formatCount(file.calls)} answered calls from ${one ? 'one run' : 'runs'} on ${runDates(file)}. ${failedCallsLine(file)} ${one ? 'This run' : 'These runs'} used Terset ${file.tersetFormat} with a rules line for each text.`,
    // The short hash fits a phone column; the link keeps the full one.
    `Questions from the open [TOON benchmark](https://github.com/toon-format/toon) (MIT), commit [${file.upstreamSha.slice(0, 7)}](https://github.com/toon-format/toon/commit/${file.upstreamSha}).`,
    answeringLine(file),
    `${costLine(file)} ${inputTokensLine(file)}`,
    `Every answer and its score: ${publishedLinks(file)}. The questions and the steps to run it yourself: [bench](${REPO_URL}/tree/main/bench).`,
    ...(earlierEffort === null ? [] : [earlierEffort]),
    ...(earlier === null ? [] : [earlier]),
  ];
}

const markdownRow = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

/** One model's table in Markdown, for /benchmark.md. */
export function accuracyMarkdownTable(model: AccuracyModel): string {
  return [markdownRow(ACCURACY_TABLE_HEAD), markdownRow(ACCURACY_TABLE_HEAD.map(() => '---')), ...accuracyTableRows(model).map(markdownRow)].join('\n');
}

/** The accuracy block all READMEs carry, word for word. */
export function accuracyReadmeBlock(file: AccuracyFile): string {
  const tag = accuracyTag(file);
  const packed = packedDataLine(file);
  const earlierEffort = accuracyEarlierEffortLine(file);
  return [
    '### Answer accuracy',
    ...(tag === null ? [] : [`${tag}.`]),
    tokenSavingLine(file),
    accuracyComparison(file),
    ...(packed ? [packed] : []),
    ...file.models.flatMap((model) => [`#### ${model.name}`, accuracyReadmeTable(model), pairedLine(model)]),
    ACCURACY_FORMAT_NOTE,
    accuracyRunsFooter(file),
    ...(earlierEffort === null ? [] : [earlierEffort]),
    ...(hasLastLineScores(file) ? [LAST_LINE_README_NOTE] : []),
    accuracySummary(file).join('\n'),
    `${costLine(file)} ${inputTokensLine(file)} ${answeringLine(file)} ${file.publishedRuns.length === 1 ? 'This run' : 'These runs'} used Terset ${file.tersetFormat} with a rules line for each text.`,
    `Method and limits: [terset.dev/benchmark](${SITE_URL}/benchmark#accuracy). Every answer and its score: ${publishedLinks(file)}.`,
  ].join('\n\n');
}

/** One model's table for the READMEs: the same cells with a plain hyphen for minus. */
export function accuracyReadmeTable(model: AccuracyModel): string {
  const line = (cells: readonly string[]): string => `| ${cells.map((cell) => cell.replace('−', '-')).join(' | ')} |`;
  return [line(ACCURACY_TABLE_HEAD), line(ACCURACY_TABLE_HEAD.map(() => '---')), ...accuracyTableRows(model).map(line)].join('\n');
}
