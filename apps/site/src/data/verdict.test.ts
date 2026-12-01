// The verdict lines come from the data, name both TOON wins, and lead every agent file.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUDGETS_ACCURACY } from './budgets-accuracy.ts';
import { BENCH_FILE, benchTotals, compareTokens } from './numbers.ts';
import { OLD_READER_LINE } from './versions.ts';
import { verdictLine, verdictNotLines, verdictNumbers } from './verdict.ts';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const ready = BENCH_FILE.status === 'ready' ? BENCH_FILE : null;

describe('agent verdict', () => {
  it('gives the sample totals and the budgets saving from the data', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const totals = benchTotals(ready);
    const [sample, budgets] = verdictNumbers(ready, BUDGETS_ACCURACY);
    expect(sample).toContain(compareTokens(totals.terset, totals.json, 'compact JSON'));
    expect(sample).toBe("Over 11 sample cases, rules included: 8.5% fewer tokens than TOON's best and 28.3% fewer tokens than compact JSON.");
    expect(budgets).toBe('Counted offline on 6 invented budgets, Terset 1.5 with its rules had 27.3% fewer tokens than TOON and 37.6% fewer tokens than compact JSON. Scores were 176 to 180 of 180 for every format. The gaps could be chance.');
  });

  it('names every case where TOON is smaller, and the old reader caveat', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const losses = ready.cases.filter((row) => row.toon < row.terset);
    const [toonLine, , oldReaders] = verdictNotLines(ready);
    for (const row of losses) expect(toonLine).toContain(row.name);
    expect(toonLine).toBe('Terset is 1.0% to 2.6% larger than TOON\'s best on 2 of 11 sample cases: Translation batch; Reviews, long text.');
    expect(oldReaders).toBe(OLD_READER_LINE);
  });

  it('throws when a total stops backing "fewer tokens in total"', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const flipped = { cases: ready.cases.map((row) => ({ ...row, toon: Math.floor(row.terset / 2) })) };
    expect(() => verdictLine(flipped, BUDGETS_ACCURACY)).toThrow('fewer tokens in total');
    expect(verdictLine(ready, BUDGETS_ACCURACY)).not.toMatch(/more accurate|smallest/u);
    // The chance caveat belongs next to the scores it qualifies, in the budgets line, not after a token claim.
    expect(verdictLine(ready, BUDGETS_ACCURACY)).toBe('Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON.');
  });

  it('leads agents.md, SKILL.md and llms.txt, and the agents page reads the same lines', () => {
    if (ready === null) throw new Error('The committed bench file is pending');
    const lines = [verdictLine(ready, BUDGETS_ACCURACY), ...verdictNumbers(ready, BUDGETS_ACCURACY), ...verdictNotLines(ready)];
    for (const file of ['../generated/agents.md', '../generated/skill.md', '../generated/llms.txt']) {
      const text = read(file);
      for (const line of lines) expect(text).toContain(line);
      expect(text.indexOf(lines[0] ?? '')).toBeLessThan(text.indexOf('npm'));
    }
    const route = read('../routes/agents.tsx');
    expect(route).toContain('lead={VERDICT}');
    expect(route).toContain('verdictNumbers(BENCH, BUDGETS_ACCURACY)');
    expect(route).toContain('verdictNotLines(BENCH)');
  });
});
