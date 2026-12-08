// The seed sweep: its summary math, its parity with the published single-seed
// counts, and the committed file equal to a fresh run.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SeedSweepSchema } from '../src/data/seed-sweep-schema.ts';
import { CASE_NAMES, SEED, buildCases } from './update-cases.ts';
import { SWEEP_OUTPUT, SWEEP_SEEDS, countCase, countSweepSeeds, summarize, summarizeSweep, sweepText } from './update-sweep.ts';
import type { SeedCounts } from './update-sweep.ts';

const BENCH = JSON.parse(readFileSync(new URL('../src/data/bench-results.json', import.meta.url), 'utf8')) as {
  cases: readonly { name: string; json: number; toon: number; terset: number }[];
};

describe('seed sweep', () => {
  it('counts strict wins and nearest-rank spreads of the one-decimal signed changes', () => {
    const row = summarize('Fixture', [
      { json: 100, toon: 80, terset: 90 },
      { json: 100, toon: 100, terset: 100 },
      { json: 200, toon: 150, terset: 120 },
      { json: 3, toon: 3, terset: 2 },
    ]);
    expect(row).toEqual({
      name: 'Fixture',
      underToon: 2,
      tiedToon: 1,
      underJson: 3,
      tiedJson: 1,
      vsJson: { p5: -40, median: -33.3, p95: 0 },
      vsToon: { p5: -33.3, median: -20, p95: 12.5 },
    });
  });

  it('counts ties apart from wins, one comparison at a time', () => {
    const row = summarize('Ties', [
      { json: 10, toon: 9, terset: 9 },
      { json: 10, toon: 9, terset: 10 },
    ]);
    expect(row).toMatchObject({ underJson: 1, tiedJson: 1, underToon: 0, tiedToon: 1 });
  });

  it('rejects a case whose wins and ties add up to more seeds than were run', () => {
    const spread = { p5: 0, median: 0, p95: 0 };
    const file = (underJson: number, tiedJson: number) => ({
      tokenizer: 'o200k_base',
      toonVersion: '4.4.0',
      firstSeed: 1,
      seeds: 10,
      cases: [{ name: 'Case', underToon: 0, tiedToon: 10, underJson, tiedJson, vsJson: spread, vsToon: spread }],
    });
    expect(SeedSweepSchema.safeParse(file(4, 6)).success).toBe(true);
    expect(SeedSweepSchema.safeParse(file(4, 7)).success).toBe(false);
  });

  it('counts the published seed exactly as the published o200k table does', () => {
    const counted = buildCases(SEED).map((row) => ({ name: row.name, ...countCase(row.data) }));
    expect(counted).toEqual(BENCH.cases.map(({ name, json, toon, terset }) => ({ name, json, toon, terset })));
  });

  // Format 1.7 takes longer to encode. Check every seed in bounded batches
  // and combine the raw counts before computing percentiles and win totals.
  const batchSize = 100;
  const offsets = Array.from({ length: Math.ceil(SWEEP_SEEDS / batchSize) }, (_, index) => index * batchSize);
  const perCase = CASE_NAMES.map((): SeedCounts[] => []);
  it.each(offsets)('counts the seed batch at offset %i', (offset) => {
    const count = Math.min(batchSize, SWEEP_SEEDS - offset);
    for (const [index, counts] of countSweepSeeds(SEED + offset, count).entries()) {
      expect(counts).toHaveLength(count);
      perCase[index]?.push(...counts);
    }
  }, 180_000);

  it('keeps the committed file equal to a fresh run of all seeds', () => {
    const committed = readFileSync(SWEEP_OUTPUT, 'utf8');
    expect(() => SeedSweepSchema.parse(JSON.parse(committed))).not.toThrow();
    expect(committed).toBe(sweepText(summarizeSweep(SEED, SWEEP_SEEDS, perCase)));
  });
});
