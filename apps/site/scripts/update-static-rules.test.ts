// The committed staticRules() and rulesFor() counts match a fresh o200k_base count of the sample cases.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BENCH_FILE } from '../src/data/numbers.ts';
import { STATIC_RULES } from '../src/data/static-rules.ts';
import { OUTPUT, buildStaticRules, staticRulesText } from './update-static-rules.ts';
import { OUTPUT as CASES_FILE } from './update-cases.ts';

describe('staticRules() break-even counts', () => {
  it('keeps the committed file equal to a fresh count', () => {
    expect(readFileSync(OUTPUT, 'utf8')).toBe(staticRulesText());
    expect(STATIC_RULES).toEqual(buildStaticRules(readFileSync(CASES_FILE, 'utf8')));
  });

  it('counts staticRules() for the default and readable profiles', () => {
    expect(STATIC_RULES.staticRules).toEqual({ default: 346, readable: 183 });
  });

  it('counts every sample case, with fitted rulesFor() from 0 to 120 tokens', () => {
    expect(STATIC_RULES.cases).toHaveLength(11);
    const rules = STATIC_RULES.cases.map((row) => row.rulesFor);
    expect(Math.min(...rules)).toBe(0);
    expect(Math.max(...rules)).toBe(120);
  });

  it('agrees with the benchmark counts for compact JSON and Terset with rulesFor()', () => {
    if (BENCH_FILE.status !== 'ready') throw new Error('The bench file is pending');
    expect(STATIC_RULES.cases.map((row) => [row.name, row.json, row.tersetData + row.rulesFor])).toEqual(BENCH_FILE.cases.map((row) => [row.name, row.json, row.terset]));
  });

  it('rejects an inputs file that is not the neutral case shape', () => {
    expect(() => buildStaticRules('{"cases":[]}')).toThrow(/Invalid --inputs file/u);
  });
});
