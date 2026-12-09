// Synthetic wearable and health MCP tool payloads frozen in bench/data/health/,
// counted offline with o200k_base. `pnpm health` writes health-data.json.
// data-check.ts validates the file against HealthDataSchema at build time.
import raw from './health-data.json' with { type: 'json' };
import { formatCount, pct } from './bench.ts';
import type { HealthCase, HealthData } from './health-data-schema.ts';

/** The committed offline health counts. */
export const HEALTH: HealthData = raw;

const HEALTH_FILE = 'apps/site/src/data/health-data.json';
const HEALTH_RECORD = 'bench/data/health/README.md';

export const HEALTH_TABLE_HEAD = [
  'Payload',
  'Rows',
  'Terset',
  'Compact JSON',
  'Pretty JSON',
  'TOON best',
  'Terset vs compact JSON',
  'Terset vs TOON',
] as const;

export type HealthTableRow = readonly [
  name: string,
  rows: string,
  terset: string,
  json: string,
  jsonPretty: string,
  toon: string,
  vsJson: string,
  vsToon: string,
];

function totals(cases: readonly HealthCase[]): {
  readonly rows: number;
  readonly terset: number;
  readonly json: number;
  readonly jsonPretty: number;
  readonly toon: number;
} {
  return cases.reduce(
    (acc, item) => ({
      rows: acc.rows + item.rows,
      terset: acc.terset + item.terset,
      json: acc.json + item.json,
      jsonPretty: acc.jsonPretty + item.jsonPretty,
      toon: acc.toon + item.toon,
    }),
    { rows: 0, terset: 0, json: 0, jsonPretty: 0, toon: 0 },
  );
}

export function healthTableRows(data: HealthData): readonly HealthTableRow[] {
  return data.cases.map((item) => [
    item.name,
    formatCount(item.rows),
    formatCount(item.terset),
    formatCount(item.json),
    formatCount(item.jsonPretty),
    formatCount(item.toon),
    pct(item.terset, item.json),
    pct(item.terset, item.toon),
  ]);
}

export function healthTotalsRow(data: HealthData): HealthTableRow {
  const sum = totals(data.cases);
  return [
    'Total',
    formatCount(sum.rows),
    formatCount(sum.terset),
    formatCount(sum.json),
    formatCount(sum.jsonPretty),
    formatCount(sum.toon),
    pct(sum.terset, sum.json),
    pct(sum.terset, sum.toon),
  ];
}

function fewerPct(terset: number, base: number): string {
  const change = Math.abs(Math.round(((terset - base) / base) * 1000) / 10);
  return `${change.toFixed(1)}%`;
}

export function healthIntro(data: HealthData): string {
  const sum = totals(data.cases);
  return `Six synthetic wearable and health MCP tool payloads (30-day and 90-day daily summaries, HRV metric histories, and timestamped multi-source measurements), counted offline with ${data.tokenizer} on Terset ${data.tersetFormat} with rulesFor(text) included. Across all ${String(data.cases.length)} payloads, Terset totals ${formatCount(sum.terset)} tokens: ${fewerPct(sum.terset, sum.json)} fewer than compact JSON (${formatCount(sum.json)}), ${fewerPct(sum.terset, sum.jsonPretty)} fewer than pretty JSON (${formatCount(sum.jsonPretty)}), and ${fewerPct(sum.terset, sum.toon)} fewer than TOON's best (${formatCount(sum.toon)}).`;
}

/** Says the table counts tokens only. Answers on the same payloads are in the health accuracy table. */
export const HEALTH_ACCURACY_NOTE = 'These are offline token counts. Live answers on the 120 frozen health questions are in the health answer accuracy table.';

export function healthLines(data: HealthData): readonly string[] {
  return data.cases.map(
    (item) =>
      `${item.name} (${formatCount(item.rows)} rows): Terset uses ${fewerPct(item.terset, item.json)} fewer tokens than compact JSON and ${fewerPct(item.terset, item.toon)} fewer than TOON.`,
  );
}

export function healthMethod(data: HealthData): string {
  return `All six payloads are synthetic and contain no personal or real health data. They were generated from seed 20261204 and frozen before counting. \`pnpm health\` counts them with ${data.tokenizer} using Terset ${data.tersetFormat} plus rulesFor(text), checks an exact UTF-8 round trip on every payload, and writes \`${HEALTH_FILE}\`. Freeze record and hashes: \`${HEALTH_RECORD}\`.`;
}
