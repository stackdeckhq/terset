import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { MIXED_ROWS_ACCURACY } from './mixed-rows-accuracy.ts';
import {
  MIXED_ROWS_HEAD,
  costPerCorrect,
  mixedRowsIntro,
  mixedRowsLinks,
  mixedRowsMarkdown,
  mixedRowsResultLines,
  mixedRowsScoreRows,
} from './mixed-rows.ts';

const REPO = new URL('../../../../', import.meta.url);

describe('mixed-rows benchmark text', () => {
  it('names the data as an invented deploy log and says what the questions ask', () => {
    const intro = mixedRowsIntro(MIXED_ROWS_ACCURACY).join(' ');
    expect(intro).toContain('invented deploy log');
    expect(intro).toContain('100 rows in log order');
    expect(intro).toContain('88 deploy events');
    expect(intro).toContain('8 shift changes and 4 notes');
    expect(intro).toContain('100 ask for a count and 100 ask for a list of event ids in log order');
    expect(intro).toContain('8,192');
    // No older version reads as the one built for this data.
    expect(intro).not.toMatch(/Format 1\.[0-4]/u);
    expect(intro).toContain('Rows marked older');
  });

  it('states the scores first, names the formats that beat Terset 1.5, then the cost and TOON', () => {
    expect(mixedRowsResultLines(MIXED_ROWS_ACCURACY)).toEqual([
      'On Claude Opus 5.5, compact JSON got 198 of 200 right, TOON 196, Terset 1.5 196, Terset 1.3 199 and Terset 1.2 200.',
      'On GPT 6.2 Sol, compact JSON got 200 of 200 right, TOON 200, Terset 1.5 200, Terset 1.3 199 and Terset 1.2 200.',
      'On Claude Opus 5.5, Terset 1.5 scored below compact JSON, Terset 1.3 and Terset 1.2.',
      'On GPT 6.2 Sol, no format scored above Terset 1.5.',
      'The paired tests found no significant difference, so these gaps could be chance.',
      'Terset 1.5 cost the least per correct answer on both models. It cost 38.9% less than compact JSON on Claude Opus 5.5 and 38.9% less on GPT 6.2 Sol.',
      'TOON cost 6.2% less per correct answer than compact JSON on Claude Opus 5.5 and 12.8% more on GPT 6.2 Sol.',
    ]);
  });

  it('refuses the cost claim when Terset 1.5 is not the cheapest per correct answer', () => {
    const file = structuredClone(MIXED_ROWS_ACCURACY);
    const sol = file.models[1];
    if (sol === undefined) throw new Error('No Sol model');
    sol.scores['terset-1.5'].totalCost = sol.scores['json-compact'].totalCost * 2;
    expect(() => mixedRowsResultLines(file)).toThrow(/cost the least/u);
  });

  it.each(['paired', 'paired15'] as const)('refuses the accuracy claim when a test in %s is significant', (key) => {
    const file = structuredClone(MIXED_ROWS_ACCURACY);
    const pair = file.models[0]?.[key][0];
    if (pair === undefined) throw new Error('No pair');
    pair.pValue = 0.01;
    expect(() => mixedRowsResultLines(file)).toThrow(/not just chance/u);
  });

  it('shows five formats per model, the current Terset before the older ones, with cost per correct answer against compact JSON', () => {
    const rows = mixedRowsScoreRows(MIXED_ROWS_ACCURACY);
    expect(MIXED_ROWS_HEAD).toEqual(['Model', 'Format', 'Correct', 'Input tokens', 'Cost per correct answer', 'vs compact JSON']);
    expect(rows).toEqual([
      ['Claude Opus 5.5', 'Compact JSON', '198 of 200', '2,109,669', '$0.0487', '-'],
      ['Claude Opus 5.5', 'TOON', '196 of 200', '1,957,069', '$0.0457', '6.2% lower'],
      ['Claude Opus 5.5', 'Terset 1.5', '196 of 200', '1,172,869', '$0.0298', '38.9% lower'],
      ['Claude Opus 5.5', 'Terset 1.3 (older)', '199 of 200', '1,367,869', '$0.0339', '30.4% lower'],
      ['Claude Opus 5.5', 'Terset 1.2 (older)', '200 of 200', '1,948,469', '$0.0451', '7.5% lower'],
      ['GPT 6.2 Sol', 'Compact JSON', '200 of 200', '1,378,068', '$0.0144', '-'],
      ['GPT 6.2 Sol', 'TOON', '200 of 200', '1,567,468', '$0.0163', '12.8% higher'],
      ['GPT 6.2 Sol', 'Terset 1.5', '200 of 200', '816,468', '$0.0088', '38.9% lower'],
      ['GPT 6.2 Sol', 'Terset 1.3 (older)', '199 of 200', '958,068', '$0.0102', '29.5% lower'],
      ['GPT 6.2 Sol', 'Terset 1.2 (older)', '200 of 200', '1,271,868', '$0.0134', '7.4% lower'],
    ]);
  });

  it('divides each total cost by its correct answers', () => {
    const opus = MIXED_ROWS_ACCURACY.models[0];
    if (opus === undefined) throw new Error('No Opus model');
    const score = opus.scores['json-compact'];
    expect(costPerCorrect(score)).toBeCloseTo(score.totalCost / 198, 12);
  });

  it('links the answers and the report of all five runs', () => {
    const links = mixedRowsLinks(MIXED_ROWS_ACCURACY);
    expect(links).toHaveLength(10);
    expect(links[0]?.label).toBe('Terset 1.5 answers for both models');
    expect(links[0]?.href).toContain('deploy-log-15-rules.json');
    expect(links[1]?.href).toContain('deploy-log-15-rules.md');
    expect(links[2]).toEqual({
      label: 'Claude Opus 5.5, compact JSON, TOON and Terset 1.2 (older) answers',
      href: 'https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-11-29/mixed-rows-opus-2026-11-29.json',
    });
    expect(links[9]?.label).toBe('GPT 6.2 Sol, Terset 1.3 (older) report');
    expect(links[9]?.href).toContain('mixed-rows-13-sol-2026-11-29.md');
  });

  it('puts the section in benchmark.md after the stress test and before the method', () => {
    const text = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);
    for (const block of mixedRowsMarkdown(MIXED_ROWS_ACCURACY)) expect(text).toContain(block);
    expect(text.indexOf('## Stress test')).toBeLessThan(text.indexOf('## Lists where a few rows differ'));
    expect(text.indexOf('## Lists where a few rows differ')).toBeLessThan(text.indexOf('## Method'));
  });

  it('names every published mixed-rows run in the bench README', () => {
    const readme = readFileSync(new URL('bench/README.md', REPO), 'utf8');
    for (const model of MIXED_ROWS_ACCURACY.models) {
      expect(readme).toContain(model.runs['1.2'].runId);
      expect(readme).toContain(model.runs['1.3'].runId);
      expect(readme).toContain(model.runs['1.5'].runId);
    }
  });

  it('writes no em dash', () => {
    const all = [
      ...mixedRowsIntro(MIXED_ROWS_ACCURACY), ...mixedRowsResultLines(MIXED_ROWS_ACCURACY),
      ...mixedRowsScoreRows(MIXED_ROWS_ACCURACY).flat(), ...mixedRowsMarkdown(MIXED_ROWS_ACCURACY),
    ].join('\n');
    expect(all).not.toContain(String.fromCodePoint(0x2014));
  });
});
