// The verdict lines come from the data, in the default format, and lead every agent file.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BENCH_FILE, benchTotals, compareTokens } from './numbers.ts';
import { SWEEP } from './sweep.ts';
import { OLD_READER_LINE } from './versions.ts';
import { sweepVerdictLine, verdictLine, verdictNotLines, verdictNumbers } from './verdict.ts';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const ready = BENCH_FILE.status === 'ready' ? BENCH_FILE : null;

describe('agent verdict', () => {
  it('gives the sample totals and the seed sweep from the data', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const totals = benchTotals(ready);
    const [sample, sweep] = verdictNumbers(ready, SWEEP);
    expect(sample).toContain(compareTokens(totals.terset, totals.json, 'compact JSON'));
    expect(sample).toBe("Over 11 sample cases, rules included: 39.8% fewer tokens than TOON's best and 52.8% fewer tokens than compact JSON.");
    expect(sweep).toBe("Across 1,000 new seeds for each of the 11 cases, Terset 1.7 used fewer tokens than TOON's best in 11,000 of 11,000 runs.");
  });

  it('throws when one sweep run stops backing "every run"', () => {
    const [first, ...rest] = SWEEP.cases;
    if (first === undefined) throw new Error('The sweep has no cases');
    expect(() => sweepVerdictLine({ ...SWEEP, cases: [{ ...first, underToon: first.underToon - 1 }, ...rest] })).toThrow('every run');
  });

  it('names every case where TOON is smaller, the tie with compact JSON, and the old reader caveat', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    expect(ready.cases.filter((row) => row.toon < row.terset)).toHaveLength(0);
    // The tie line stays true only while some sample case ties compact JSON and none loses to it.
    expect(ready.cases.some((row) => row.terset === row.json)).toBe(true);
    expect(ready.cases.every((row) => row.terset <= row.json)).toBe(true);
    expect(verdictNotLines(ready).at(-1)).toBe(OLD_READER_LINE);
  });

  it('throws when a total stops backing "fewer tokens in total"', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const flipped = { cases: ready.cases.map((row) => ({ ...row, toon: Math.floor(row.terset / 2) })) };
    expect(() => verdictLine(flipped)).toThrow('fewer tokens in total');
    expect(verdictLine(ready)).toBe('Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON.');
  });

  it('leads agents.md, SKILL.md and llms.txt, and the agents page reads the same lines', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const lines = [verdictLine(ready), ...verdictNumbers(ready, SWEEP), ...verdictNotLines(ready)];
    for (const file of ['../generated/agents.md', '../generated/skill.md', '../generated/llms.txt']) {
      const text = read(file);
      for (const line of lines) expect(text).toContain(line);
      expect(text.indexOf(lines[0] ?? '')).toBeLessThan(text.indexOf('npm'));
    }
    const route = read('../routes/agents.tsx');
    expect(route).toContain('lead={VERDICT}');
    expect(route).toContain('verdictNumbers(BENCH, SWEEP)');
    expect(route).toContain('verdictNotLines(BENCH)');
  });
});
