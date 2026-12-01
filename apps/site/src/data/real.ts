// Real public data the site shows: frozen files nobody tuned the encoder on,
// counted with o200k_base. `pnpm real` writes real-data.json. The file is typed
// without zod, so the browser skips it. data-check.ts proves it against RealDataSchema.
// Losses show as measured: a change too small to round shows in tokens.
import raw from './real-data.json' with { type: 'json' };
import { benchTotals, formatCount, pct } from './bench.ts';
import type { CaseRow } from './bench.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';

/** The committed counts. */
export const REAL: RealData = raw;

const REAL_FILE = 'apps/site/src/data/real-data.json';
const REAL_RECORD = 'bench/data/real/README.md';

export const REAL_TABLE_HEAD = ['File', 'Terset', 'Compact JSON', 'Pretty JSON', 'TOON best', 'Terset vs compact JSON', 'Terset vs TOON'] as const;

/** One cell per REAL_TABLE_HEAD column, in the same order. */
export type RealTableRow = readonly [name: string, terset: string, json: string, jsonPretty: string, toon: string, vsJson: string, vsToon: string];

const tokenWord = (amount: number): string => (amount === 1 ? 'token' : 'tokens');

/** Signed change from `base` to Terset, like the sample table. When it rounds to 0.0% but the counts differ, the difference in tokens. */
export function realChange(terset: number, base: number): string {
  const change = pct(terset, base);
  const diff = terset - base;
  if (change !== '0.0%' || diff === 0) return change;
  return `${diff > 0 ? '+' : '−'}${formatCount(Math.abs(diff))} ${tokenWord(Math.abs(diff))}`;
}

export function realTableRows(data: RealData): readonly RealTableRow[] {
  return data.files.map((file) => [file.name, formatCount(file.terset), formatCount(file.json), formatCount(file.jsonPretty), formatCount(file.toon), realChange(file.terset, file.json), realChange(file.terset, file.toon)]);
}

/** "10.0% fewer tokens than X", "1 more token than X" or "as many tokens as X". */
function versus(terset: number, base: number, name: string): string {
  const diff = terset - base;
  if (diff === 0) return `as many tokens as ${name}`;
  const change = Math.abs(Math.round((diff / base) * 1000) / 10);
  const more = diff > 0 ? 'more' : 'fewer';
  if (change === 0) return `${formatCount(Math.abs(diff))} ${more} ${tokenWord(Math.abs(diff))} than ${name}`;
  return `${change.toFixed(1)}% ${more} tokens than ${name}`;
}

/** One line per file: Terset against compact JSON and against TOON, wins and losses alike. */
export function realLines(data: RealData): readonly string[] {
  return data.files.map((file) => `${file.name}: Terset has ${versus(file.terset, file.json, 'compact JSON')} and ${versus(file.terset, file.toon, 'TOON')}.`);
}

/**
 * One format against Terset on one file, when it ties Terset or is smaller. Null when Terset is smaller.
 * The loss is stated from Terset's side, so the percentage is the one the table shows.
 */
function keepPart(name: string, other: number, terset: number): string | null {
  if (other > terset) return null;
  const counts = `(${formatCount(terset)} vs ${formatCount(other)})`;
  return other === terset ? `Terset ties ${name} ${counts}` : `Terset has ${versus(terset, other, name)} ${counts}`;
}

/** One line per real file where TOON's best or compact JSON ties Terset or is smaller, for "When to keep something else". */
export function realKeepElse(data: RealData): readonly string[] {
  return data.files.flatMap((file) => {
    const parts = [keepPart("TOON's best", file.toon, file.terset), keepPart('compact JSON', file.json, file.terset)].filter((part) => part !== null);
    return parts.length === 0 ? [] : [`Real data, ${file.name}: ${parts.join('. ')}.`];
  });
}

/** The sample cases and the real file where TOON drops its table, named in the home TOON line. */
const TOON_GAP_CASES = { uneven: 'UI text, uneven rows', lineItems: 'Orders with line items' } as const;
const TOON_GAP_FILE = 'USGS earthquakes, one day';

/** How much smaller Terset is than TOON's best, as a share of TOON. */
const toonShare = (terset: number, toon: number): number => (toon - terset) / toon;

/**
 * Where the gap to TOON is widest: "Terset used 36.2% fewer tokens than TOON on UI text with
 * uneven rows, ...". Throws when a named sample case is no longer among the three widest gaps,
 * or the real file's gap is no wider than the total over every sample case.
 */
export function toonGapLine(cases: readonly CaseRow[], data: RealData): string {
  const totals = benchTotals({ cases });
  const total = toonShare(totals.terset, totals.toon);
  if (total <= 0) throw new Error('Terset is not smaller than TOON over the sample cases');
  const ranked = [...cases].sort((a, b) => toonShare(b.terset, b.toon) - toonShare(a.terset, a.toon)).slice(0, 3).map((row) => row.name);
  const pick = (name: string): CaseRow => {
    const row = cases.find((item) => item.name === name);
    if (row === undefined || !ranked.includes(name) || toonShare(row.terset, row.toon) <= total) throw new Error(`"${name}" is not among the three widest gaps to TOON`);
    return row;
  };
  const uneven = pick(TOON_GAP_CASES.uneven);
  const lineItems = pick(TOON_GAP_CASES.lineItems);
  const file = data.files.find((item) => item.name === TOON_GAP_FILE);
  if (file === undefined || toonShare(file.terset, file.toon) <= total) {
    throw new Error(`The real file "${TOON_GAP_FILE}" no longer has a wider gap to TOON than the sample total`);
  }
  // Every share here is above the positive total share, so each reads as "fewer".
  const fewer = (terset: number, toon: number): string => `${(toonShare(terset, toon) * 100).toFixed(1)}% fewer`;
  return `The gap is widest where records are uneven or nested. Terset used ${fewer(uneven.terset, uneven.toon)} tokens than TOON on UI text with uneven rows, ${fewer(lineItems.terset, lineItems.toon)} on orders with line items and ${fewer(file.terset, file.toon)} on the real USGS earthquake file.`;
}

export function realIntro(data: RealData): string {
  return `The sample cases are made up. These ${String(data.files.length)} files are real public data, counted with ${data.tokenizer} the same way.`;
}

/** Where the data comes from, when it was frozen, and how it was counted. */
export function realMethod(data: RealData): string {
  const days = [...new Set(data.files.map((file) => file.fetched))].join(' and ');
  return `The files are the USGS earthquake feed for one day and the National Weather Service forecast grid for one square in Washington, DC. Both are US public domain. They were fetched and frozen on ${days}, before any count. \`pnpm real\` counts them as the sample table does. The offline counts use Terset ${DEFAULT_FORMAT} with rulesFor(text) and the smaller of TOON's comma and tab forms. It writes \`${REAL_FILE}\`. Sources and hashes are in \`${REAL_RECORD}\`.`;
}
