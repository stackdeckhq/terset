// The /compare copy: Terset, TOON and compact JSON on one small example, the sample totals,
// answer accuracy and when to keep JSON or TOON. Every number is read from a data file, and a
// claim the data stops backing throws instead of printing. The page counts with o200k_base only
// and names no model, so it holds no product name beyond the three formats.
import { ACCURACY, accuracyIntro, accuracyOverlapLine, countWord, formatRow, holmNote, modelsPhrase, tokenSource } from './accuracy.ts';
import type { AccuracyFile } from './accuracy.ts';
import type { AccuracyFormat } from './accuracy-schema.ts';
import { benchTotals, compareTokens, formatCount, jsonKeepNote, toonKeepNote } from './bench.ts';
import type { Counter } from './counters.ts';
import { COMPARE_TOON_SHAPE } from './docs.ts';
import type { CompareSample } from './generated-schema.ts';
import { SAMPLE_LABELS } from './samples.ts';
import { GO_MODULE_PATH } from './site.ts';

export const COMPARE_TITLE = 'Terset, TOON and JSON';
export const COMPARE_KICKER = 'Compare';
export const COMPARE_LEAD = 'Terset, TOON and compact JSON are three ways to put a list of JSON records in a prompt. Here is the same data in each and what each costs in tokens.';

/** What each format is, in plain words. No line here holds a number. */
export const COMPARE_FORMATS: readonly { readonly name: string; readonly about: string }[] = [
  {
    name: 'Compact JSON',
    about: '`JSON.stringify(value)`, with no spaces or line breaks. Every model and every tool reads it. It repeats every key in every record, and the model reads each repeat as input tokens.',
  },
  {
    name: 'TOON',
    about: 'A text format for prompts, from the `@toon-format/toon` package. It writes nested objects with indents, like YAML. A list of records that all share the same fields becomes a table: the field names once, then one line per record.',
  },
  {
    name: 'Terset',
    about: `A text format for prompts, from \`@stackdeck/terset\` on npm, \`terset\` on PyPI, \`terset\` on crates.io and \`${GO_MODULE_PATH}\` for Go. It writes each list of records as one table: a header row of field names, then one row per record, split by tabs. A short rules line, fitted to the text, goes right before the data.`,
  },
];

/** Where TOON and Terset part ways, from the README copy. */
export const COMPARE_SHAPE_LINE = COMPARE_TOON_SHAPE;

/** The label above each window in the side-by-side view. */
export function compareLabels(sample: CompareSample): { readonly json: string; readonly toon: string; readonly terset: string } {
  return {
    json: `Compact JSON, ${formatCount(sample.tokens.json)} tokens`,
    toon: `TOON, ${sample.toonForm} form, ${formatCount(sample.tokens.toon)} tokens`,
    terset: `Terset, ${formatCount(sample.tokens.terset)} tokens with its rules line`,
  };
}

/**
 * The example in words: how many records, and each format's count. TOON is the smaller of its
 * two forms, and the Terset count holds its rules line, so neither side is shown at its worst.
 */
export function compareSampleLines(sample: CompareSample): readonly string[] {
  const { json, toon, terset, rules } = sample.tokens;
  if (rules >= terset) throw new Error('The compare example says the rules line is part of the Terset count, and the counts no longer support it');
  return [
    `The same ${formatCount(sample.records)} records, each with the same fields. This is the shape TOON writes as a table. Counts are from o200k_base. TOON is shown in its ${sample.toonForm} form, the smaller of its two. The Terset count includes its ${formatCount(rules)}-token rules line.`,
    `Here Terset has ${lowerFirst(compareTokens(terset, toon, 'TOON'))} and ${lowerFirst(compareTokens(terset, json, 'compact JSON'))}.`,
  ];
}

/**
 * The home page sample where records are uneven, in one line: TOON's best and Terset with rules.
 * Throws when Terset is no longer under TOON there, since the line follows the shape claim.
 */
export function compareUnevenLine(counter: Counter): string {
  const servers = counter.samples.servers;
  if (servers.terset >= servers.toon) throw new Error('The uneven sample line says Terset is under TOON on the servers sample, and the data no longer supports it');
  return `On the ${SAMPLE_LABELS.servers} sample from the home page, where two records carry fields the others lack, TOON's best is ${formatCount(servers.toon)} tokens and Terset is ${formatCount(servers.terset)}, rules included: ${lowerFirst(compareTokens(servers.terset, servers.toon, 'TOON'))}.`;
}

/** The sample case totals on one counter, against TOON's best and compact JSON. Throws when Terset stops being under both. */
export function compareTotalsLine(counter: Counter): string {
  const totals = benchTotals(counter);
  if (totals.terset >= totals.toon || totals.terset >= totals.json) throw new Error('The compare totals line says Terset totals fewer tokens, and the data no longer supports it');
  return `Over all ${formatCount(counter.cases.length)} sample cases on ${counter.name}, Terset totals ${formatCount(totals.terset)} tokens with its rules lines, TOON's best ${formatCount(totals.toon)} and compact JSON ${formatCount(totals.json)}. That is ${lowerFirst(compareTokens(totals.terset, totals.toon, "TOON's best"))} and ${lowerFirst(compareTokens(totals.terset, totals.json, 'compact JSON'))}.`;
}

/** The three formats this page compares, in the order and words it uses mid-sentence. */
const ACCURACY_NAMES: readonly (readonly [AccuracyFormat, string])[] = [
  ['terset', 'Terset'],
  ['toon', 'TOON'],
  ['json-compact', 'compact JSON'],
];

/** Per-model right-answer counts in file.models order, never dropping tied models. */
function scores(file: AccuracyFile, format: AccuracyFormat): string {
  const values = file.models.map((model) => formatCount(formatRow(model, format).correct));
  return values.length === 1 ? (values[0] ?? '') : `${values.slice(0, -1).join(', ')} and ${values.at(-1) ?? ''}`;
}

/** Right answers per format, in model order: "Right answers out of 244: Terset 240, 242, 225 and 148, ...". */
export function compareScoresLine(file: AccuracyFile = ACCURACY): string {
  const totals = new Set(file.models.flatMap((model) => model.rows.map((row) => row.total)));
  const [total] = totals;
  if (totals.size !== 1 || total === undefined || total !== file.questions) throw new Error('The scores line says every format answered the same questions, and the data no longer supports it');
  const parts = ACCURACY_NAMES.map(([format, name]) => `${name} ${scores(file, format)}`);
  return `Right answers out of ${formatCount(total)} on ${modelsPhrase(file, 'unnamed')}: ${parts.join(', ')}.`;
}

/** Unnamed paired direction against compact JSON and Holm summary for /compare. */
export function comparePairedLine(file: AccuracyFile = ACCURACY): string {
  const deltas = file.models.map((model) => model.paired.tersetOnlyWins - model.paired.compactOnlyWins);
  const ahead = deltas.filter((d) => d > 0);
  const behind = deltas.filter((d) => d < 0);
  const tied = deltas.filter((d) => d === 0);
  const fmt = (values: readonly number[]): string => values.map((v) => `${v > 0 ? '+' : '-'}${formatCount(Math.abs(v))}`).join(', ');
  const parts: string[] = [];
  if (ahead.length) parts.push(`ahead on ${countWord(ahead.length)} ${ahead.length === 1 ? 'model' : 'models'} (${fmt(ahead)})`);
  if (behind.length) parts.push(`behind on ${countWord(behind.length)} ${behind.length === 1 ? 'model' : 'models'} (${fmt(behind)})`);
  if (tied.length) parts.push(`tied on ${countWord(tied.length)} ${tied.length === 1 ? 'model' : 'models'}`);
  const minP = Math.min(...file.models.map((model) => model.paired.pValue));
  const pText = minP < 0.0001 ? '< 0.0001' : `= ${String(Number(minP.toFixed(4)))}`;
  const pNote = file.models.length === 1 ? `exact two-sided McNemar p ${pText}` : `smallest exact two-sided McNemar p ${pText}`;
  const summary = `On paired questions against compact JSON, Terset was ${parts.join(' and ')}; ${pNote}, unadjusted.`;
  return [summary, holmNote(file)].filter(Boolean).join(' ');
}

/** The accuracy intro with no model named. */
export function compareIntroLine(file: AccuracyFile = ACCURACY): string {
  return accuracyIntro(file, 'unnamed');
}

/** The overlap sentence with no model named. */
export function compareOverlapLine(file: AccuracyFile = ACCURACY): string {
  return accuracyOverlapLine(file, 'unnamed');
}

/** "19.4% and 22.6%", the share of input tokens Terset saved on each model, lowest first. Throws on a loss. */
function inputSavings(file: AccuracyFile, base: AccuracyFormat): string {
  const shares = file.models.map((model) => {
    const terset = formatRow(model, 'terset').inputTokens;
    const other = formatRow(model, base).inputTokens;
    if (terset >= other) throw new Error(`The input line says Terset sent fewer input tokens than ${base} on every model, and the data no longer supports it`);
    return Math.round((1 - terset / other) * 1000) / 10;
  });
  const values = [...new Set(shares)].sort((a, b) => a - b).map((value) => `${value.toFixed(1)}%`);
  return values.length === 1 ? (values[0] ?? '') : `${values.slice(0, -1).join(', ')} and ${values.at(-1) ?? ''}`;
}

/** What the same runs cost in input tokens, counted the way the runs counted them. */
export function compareInputLine(file: AccuracyFile = ACCURACY): string {
  const source = tokenSource(file);
  const count = source === 'mixed' ? 'using API reports or o200k_base counts for CLI prompts'
    : source === 'o200k_base' ? 'counted with o200k_base on the submitted prompt' : "by each model's own count";
  return `On the same ${file.publishedRuns.length === 1 ? 'run' : 'runs'}, Terset sent ${inputSavings(file, 'toon')} fewer input tokens than TOON and ${inputSavings(file, 'json-compact')} fewer than compact JSON, ${count}.`;
}

/** When to keep compact JSON or TOON, from the sample cases on one counter, then the lines that need no number. */
export function compareKeepLines(counter: Counter): readonly string[] {
  return [
    toonKeepNote(counter),
    jsonKeepNote(counter),
    'Compact JSON can be smaller for config with no lists and for tiny data, because Terset adds a rules line.',
    'When the model must write records, Terset reads back flat records and one level of nested objects with writePrompt and readRows. Ask for JSON for any other answer.',
    'Keep JSON when the reader is not a model, or when a tool down the line expects JSON.',
  ].filter((line) => line !== '');
}

function lowerFirst(text: string): string {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}
