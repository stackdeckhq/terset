// The staticRules() vs rulesFor() section: break-even math and the generated text.
import { describe, expect, it } from 'vitest';
import { STATIC_RULES, STATIC_RULES_HEAD, breakEven, ordinal, staticRulesIntro, staticRulesLines, staticRulesMarkdown, staticRulesNotes, staticRulesRows } from './static-rules.ts';
import type { StaticRulesFile } from './static-rules-schema.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE } from './numbers.ts';

const row = (json: number, tersetData: number) => ({ name: 'x', json, tersetData, rulesFor: 0 });

describe('breakEven', () => {
  it('finds the first result count where staticRules() plus Terset data costs no more than compact JSON', () => {
    expect(breakEven(346, row(1448, 806))).toEqual({ even: 1, ahead: 1 });
    expect(breakEven(346, row(697, 459))).toEqual({ even: 2, ahead: 2 });
    expect(breakEven(346, row(251, 250))).toEqual({ even: 346, ahead: 347 });
    expect(breakEven(10, row(7, 2))).toEqual({ even: 2, ahead: 3 });
  });

  it('never breaks even when Terset data is not smaller than compact JSON', () => {
    expect(breakEven(346, row(63, 63))).toBeNull();
    expect(breakEven(346, row(60, 63))).toBeNull();
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 111, 346, 347].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '111th', '346th', '347th']);
  });
});

describe('staticRules() section text', () => {
  it('gives the committed counts per case', () => {
    expect(STATIC_RULES_HEAD).toEqual(['Case', 'Compact JSON', 'Terset data', 'rulesFor()', 'Breaks even at', 'Ahead from']);
    expect(staticRulesRows(STATIC_RULES)).toEqual([
      ['UI text, uneven rows', '697', '459', '34', '2nd', '2nd'],
      ['UI text, uniform rows', '737', '430', '21', '2nd', '2nd'],
      ['Translation batch', '1,448', '806', '39', '1st', '1st'],
      ['File list, short', '12,808', '5,020', '32', '1st', '1st'],
      ['File list, long', '19,969', '9,417', '67', '1st', '1st'],
      ['200 users', '9,051', '3,531', '63', '1st', '1st'],
      ['Metrics, numbers and booleans', '4,798', '1,590', '57', '1st', '1st'],
      ['Deep nested config', '251', '250', '0', '346th', '347th'],
      ['Mixed-type array', '63', '63', '0', 'never', 'never'],
      ['Reviews, long text', '4,308', '3,421', '39', '1st', '1st'],
      ['Orders with line items', '4,678', '2,283', '120', '1st', '1st'],
    ]);
  });

  it('states the static and fitted rule sizes', () => {
    expect(staticRulesIntro(STATIC_RULES)).toBe(
      'staticRules() is every reading rule in one block for a reusable system prompt: 346 tokens by default and 183 with the readable profile. rulesFor(text) fits the rules to one text: 0 to 120 tokens per case on the 11 sample cases.',
    );
  });

  it('summarizes break-even against compact JSON', () => {
    expect(staticRulesLines(STATIC_RULES)).toEqual([
      'Against compact JSON, staticRules() sent once plus Terset data for each result breaks even on the 1st result on 7 of 11 cases and on the 2nd result on 2 (UI text, uneven rows; UI text, uniform rows).',
      'Deep nested config needs 346 results to break even and 347 to come out ahead.',
      'Mixed-type array never breaks even: its Terset data is not smaller than its compact JSON.',
    ]);
  });

  it('says the counts are uncached and when to skip staticRules()', () => {
    const notes = staticRulesNotes(STATIC_RULES);
    expect(notes).toEqual([
      'These are uncached token counts in a single context. Prompt caching pulls break-even earlier, by an amount that depends on provider pricing.',
      'For small objects where rulesFor() returns nothing, skip staticRules() and send the data alone. Here that is Deep nested config and Mixed-type array.',
    ]);
  });

  it('builds the Markdown section with no dashes', () => {
    const md = staticRulesMarkdown(STATIC_RULES).join('\n\n');
    expect(md).toContain('## staticRules() or rulesFor()');
    expect(md).toContain('| Case | Compact JSON | Terset data | rulesFor() | Breaks even at | Ahead from |');
    expect(md).toContain('| Deep nested config | 251 | 250 | 0 | 346th | 347th |');
    expect(md).toContain('- Deep nested config needs 346 results to break even and 347 to come out ahead.');
    expect(md).toContain('uncached token counts in a single context');
    expect(md).not.toMatch(/[\u2013\u2014]/u);
  });

  it('appears in benchmark.md only once token counts are published', () => {
    expect(benchmarkMarkdown(BENCH_FILE)).toContain('## staticRules() or rulesFor()');
    expect(benchmarkMarkdown({ status: 'pending', reason: 'Not measured yet.' })).not.toContain('staticRules() or rulesFor()');
  });

  it('handles a file where every case breaks even on the 1st result and none needs rules', () => {
    const file: StaticRulesFile = { tokenizer: 'o200k_base', staticRules: { default: 10, readable: 5 }, cases: [{ name: 'A', json: 100, tersetData: 50, rulesFor: 3 }] };
    expect(staticRulesLines(file)).toEqual(['Against compact JSON, staticRules() sent once plus Terset data for each result breaks even on the 1st result on 1 of 1 case.']);
    expect(staticRulesNotes(file)).toEqual(['These are uncached token counts in a single context. Prompt caching pulls break-even earlier, by an amount that depends on provider pricing.', 'For small objects where rulesFor() returns nothing, skip staticRules() and send the data alone.']);
  });

  it('names every case that never breaks even', () => {
    const file: StaticRulesFile = { tokenizer: 'o200k_base', staticRules: { default: 10, readable: 5 }, cases: [{ name: 'A', json: 5, tersetData: 5, rulesFor: 0 }, { name: 'B', json: 4, tersetData: 6, rulesFor: 0 }] };
    expect(staticRulesLines(file)).toEqual(['A and B never break even: their Terset data is not smaller than their compact JSON.']);
  });
});
