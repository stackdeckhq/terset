// The staticRules() vs rulesFor() section: break-even math and the generated text.
import { describe, expect, it } from 'vitest';
import { STATIC_RULES, STATIC_RULES_CACHE_NOTE, STATIC_RULES_HEAD, STATIC_RULES_TABLE_NOTE, breakEven, ordinal, staticRulesIntro, staticRulesLines, staticRulesMarkdown, staticRulesNotes, staticRulesRows } from './static-rules.ts';
import type { StaticRulesFile } from './static-rules-schema.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE } from './numbers.ts';

const row = (rulesFor: number) => ({ rulesFor });

describe('breakEven', () => {
  it('finds the first result count where staticRules() once costs no more than rulesFor() on every result', () => {
    expect(breakEven(346, row(34))).toEqual({ even: 11, ahead: 11 });
    expect(breakEven(346, row(120))).toEqual({ even: 3, ahead: 3 });
    expect(breakEven(346, row(1))).toEqual({ even: 346, ahead: 347 });
    expect(breakEven(346, row(400))).toEqual({ even: 1, ahead: 1 });
    expect(breakEven(10, row(5))).toEqual({ even: 2, ahead: 3 });
  });

  it('ignores the data size, which both sides send on every result', () => {
    const uiText = { name: 'x', json: 697, tersetData: 459, rulesFor: 34 };
    expect(breakEven(346, uiText)).toEqual(breakEven(346, row(34)));
  });

  it('never breaks even when rulesFor() is empty', () => {
    expect(breakEven(346, row(0))).toBeNull();
    expect(breakEven(346, row(-1))).toBeNull();
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 111, 346, 347].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '111th', '346th', '347th']);
  });
});

describe('staticRules() section text', () => {
  it('gives the committed counts per case', () => {
    expect(STATIC_RULES_HEAD).toEqual(['Case', 'Compact JSON', 'Terset data', 'rulesFor()', 'Breaks even at', 'Ahead from']);
    expect(staticRulesRows(STATIC_RULES)).toEqual([
      ['UI text, uneven rows', '697', '459', '34', '11th', '11th'],
      ['UI text, uniform rows', '737', '430', '21', '17th', '17th'],
      ['Translation batch', '1,448', '806', '39', '9th', '9th'],
      ['File list, short', '12,808', '5,020', '32', '11th', '11th'],
      ['File list, long', '19,969', '9,417', '67', '6th', '6th'],
      ['200 users', '9,051', '3,531', '63', '6th', '6th'],
      ['Metrics, numbers and booleans', '4,798', '1,590', '57', '7th', '7th'],
      ['Deep nested config', '251', '250', '0', 'never', 'never'],
      ['Mixed-type array', '63', '63', '0', 'never', 'never'],
      ['Reviews, long text', '4,308', '3,421', '39', '9th', '9th'],
      ['Orders with line items', '4,678', '2,283', '120', '3rd', '3rd'],
    ]);
  });

  it('states the static and fitted rule sizes', () => {
    expect(staticRulesIntro(STATIC_RULES)).toBe(
      'staticRules() is every reading rule in one block for a reusable system prompt: 346 tokens by default and 183 with the readable profile. rulesFor(text) fits the rules to one text: 0 to 120 tokens per case on the 11 sample cases.',
    );
  });

  it('compares against rulesFor() in the table note', () => {
    expect(STATIC_RULES_TABLE_NOTE).toContain('than Terset data with rulesFor() on every result');
    expect(STATIC_RULES_TABLE_NOTE).not.toContain('than the same results as compact JSON');
  });

  it('summarizes break-even against rulesFor() on every result', () => {
    expect(staticRulesLines(STATIC_RULES)).toEqual([
      'Against rulesFor() on every result, staticRules() sent once breaks even between the 3rd and 17th result on 9 of 11 cases.',
      'By result: 3rd (Orders with line items), 6th (File list, long; 200 users), 7th (Metrics, numbers and booleans), 9th (Translation batch; Reviews, long text), 11th (UI text, uneven rows; File list, short) and 17th (UI text, uniform rows).',
      'Deep nested config and Mixed-type array never break even: rulesFor() is empty for them, so staticRules() only adds tokens.',
    ]);
  });

  it('names exact ties where breaking even and coming out ahead differ', () => {
    const file: StaticRulesFile = { tokenizer: 'o200k_base', staticRules: { default: 10, readable: 5 }, cases: [{ name: 'A', json: 9, tersetData: 8, rulesFor: 5 }, { name: 'B', json: 9, tersetData: 8, rulesFor: 3 }] };
    expect(staticRulesLines(file)).toEqual([
      'Against rulesFor() on every result, staticRules() sent once breaks even between the 2nd and 4th result on 2 of 2 cases.',
      'By result: 2nd (A) and 4th (B).',
      'A breaks even on the 2nd result and comes out ahead from the 3rd.',
    ]);
  });

  it('says the counts are uncached and when to skip staticRules()', () => {
    const notes = staticRulesNotes(STATIC_RULES);
    expect(notes).toEqual([
      'These are uncached token counts in a single context. Prompt caching does not change token counts. Whether it moves the break-even in dollars depends on the provider’s cache pricing and on the cached prefix meeting its minimum length and getting cache hits across calls.',
      'For small objects where rulesFor() returns nothing, skip staticRules() and send the data alone. Here that is Deep nested config and Mixed-type array.',
    ]);
  });

  it('builds the Markdown section with no dashes', () => {
    const md = staticRulesMarkdown(STATIC_RULES).join('\n\n');
    expect(md).toContain('## staticRules() or rulesFor()');
    expect(md).toContain('| Case | Compact JSON | Terset data | rulesFor() | Breaks even at | Ahead from |');
    expect(md).toContain('| Deep nested config | 251 | 250 | 0 | never | never |');
    expect(md).toContain('| UI text, uneven rows | 697 | 459 | 34 | 11th | 11th |');
    expect(md).toContain('- By result: 3rd (Orders with line items)');
    expect(md).not.toContain('Prompt caching pulls');
    expect(md).toContain('uncached token counts in a single context');
    expect(md).not.toMatch(/[\u2013\u2014]/u);
  });

  it('appears in benchmark.md only once token counts are published', () => {
    expect(benchmarkMarkdown(BENCH_FILE)).toContain('## staticRules() or rulesFor()');
    expect(benchmarkMarkdown({ status: 'pending', reason: 'Not measured yet.' })).not.toContain('staticRules() or rulesFor()');
  });

  it('handles a file with one break-even result and no empty rulesFor()', () => {
    const file: StaticRulesFile = { tokenizer: 'o200k_base', staticRules: { default: 10, readable: 5 }, cases: [{ name: 'A', json: 100, tersetData: 50, rulesFor: 12 }] };
    expect(staticRulesLines(file)).toEqual(['Against rulesFor() on every result, staticRules() sent once breaks even on the 1st result on 1 of 1 case (A).']);
    expect(staticRulesNotes(file)).toEqual([STATIC_RULES_CACHE_NOTE, 'For small objects where rulesFor() returns nothing, skip staticRules() and send the data alone.']);
  });

  it('says caching changes dollars, not token counts', () => {
    expect(STATIC_RULES_CACHE_NOTE).toContain('Prompt caching does not change token counts.');
    expect(STATIC_RULES_CACHE_NOTE).toContain('minimum length');
    expect(STATIC_RULES_CACHE_NOTE).not.toMatch(/earlier/u);
  });

  it('names every case that never breaks even', () => {
    const file: StaticRulesFile = { tokenizer: 'o200k_base', staticRules: { default: 10, readable: 5 }, cases: [{ name: 'A', json: 50, tersetData: 5, rulesFor: 0 }, { name: 'B', json: 4, tersetData: 6, rulesFor: 0 }] };
    expect(staticRulesLines(file)).toEqual(['A and B never break even: rulesFor() is empty for them, so staticRules() only adds tokens.']);
    const single: StaticRulesFile = { ...file, cases: file.cases.slice(0, 1) };
    expect(staticRulesLines(single)).toEqual(['A never breaks even: rulesFor() is empty for it, so staticRules() only adds tokens.']);
  });
});
