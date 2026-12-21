import { describe, expect, it } from 'vitest';
import { ACCURACY, shortModelName } from './accuracy.ts';
import { PAIRED_TABLE_HEAD, PAIRED_TABLE_NOTE, PAIRED_TABLE_TITLE, formatPValue, pairedMarkdown, pairedTableRows } from './accuracy-paired.ts';

describe('paired answers table against compact JSON', () => {
  it('shows the discordant pairs and exact p of every published model', () => {
    expect(PAIRED_TABLE_HEAD).toEqual(['Model', 'Only Terset / Only JSON', 'Exact p']);
    expect(pairedTableRows(ACCURACY, shortModelName)).toEqual([
      ['Sol', '4 / 3', '1'],
      ['Helium', '3 / 1', '0.625'],
      ['Opus', '5 / 6', '1'],
      ['Sonnet', '6 / 10', '0.4545'],
      ['Haiku', '24 / 20', '0.6516'],
      ['Terra', '7 / 17', '0.0639'],
      ['Luna', '15 / 29', '0.0488'],
    ]);
  });

  it('prints small p values as a bound and keeps the copy free of long dashes', () => {
    expect(formatPValue(0.00005)).toBe('< 0.0001');
    expect(formatPValue(0.45454545)).toBe('0.4545');
    expect(formatPValue(1)).toBe('1');
    for (const text of [PAIRED_TABLE_TITLE, PAIRED_TABLE_NOTE, ...PAIRED_TABLE_HEAD]) expect(text).not.toMatch(/[\u2013\u2014]/u);
  });

  it('renders the same rows in Markdown for /benchmark.md and the READMEs', () => {
    const md = pairedMarkdown(ACCURACY, shortModelName, '####').join('\n\n');
    expect(md).toContain(`#### ${PAIRED_TABLE_TITLE}`);
    expect(md).toContain('| Model | Only Terset / Only JSON | Exact p |');
    expect(md).toContain('| Haiku | 24 / 20 | 0.6516 |');
    expect(md).toContain(PAIRED_TABLE_NOTE);
  });
});
