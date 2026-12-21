import { describe, expect, it } from 'vitest';
import { ACCURACY, shortModelName } from './accuracy.ts';
import { LAST_LINE_HEAD, LAST_LINE_NOTE, LAST_LINE_README_NOTE, hasLastLineScores, lastLineMarkdown, lastLineTableRows } from './accuracy-last-line.ts';

describe('secondary final-line scoring table', () => {
  it('renders strict and final-line scores for every published model and format', () => {
    expect(hasLastLineScores(ACCURACY)).toBe(true);
    expect(LAST_LINE_HEAD).toEqual(['Model', 'Terset', 'Compact JSON', 'Pretty JSON', 'TOON', 'Only Terset / Only JSON']);
    const rows = lastLineTableRows(ACCURACY, shortModelName);
    expect(rows).toEqual([
      ['Sol', '240 -> 240', '239 -> 239', '238 -> 238', '240 -> 240', '4 / 3 -> 4 / 3'],
      ['Helium', '242 -> 242', '240 -> 240', '240 -> 240', '243 -> 243', '3 / 1 -> 3 / 1'],
      ['Opus', '236 -> 243', '237 -> 240', '240 -> 241', '242 -> 243', '5 / 6 -> 3 / 0'],
      ['Sonnet', '233 -> 239', '237 -> 240', '235 -> 240', '238 -> 243', '6 / 10 -> 3 / 4'],
      ['Haiku', '221 -> 227', '217 -> 219', '208 -> 215', '199 -> 218', '24 / 20 -> 23 / 15'],
      ['Terra', '225 -> 225', '235 -> 235', '231 -> 231', '230 -> 230', '7 / 17 -> 7 / 17'],
      ['Luna', '148 -> 148', '162 -> 162', '164 -> 164', '163 -> 163', '15 / 29 -> 15 / 29'],
    ]);
    const md = lastLineMarkdown(ACCURACY, shortModelName).join('\n');
    expect(md).toContain('### Secondary check: final-line scoring');
    expect(md).toContain('| Opus | 236 -> 243 | 237 -> 240 | 240 -> 241 | 242 -> 243 | 5 / 6 -> 3 / 0 |');
    expect(md).toContain('Only Terset / Only JSON counts questions where exactly one of Terset and compact JSON was right');
    expect(LAST_LINE_NOTE).not.toMatch(/[\u2013\u2014]/u);
    expect(LAST_LINE_README_NOTE).not.toMatch(/[\u2013\u2014]/u);
  });

  it('omits the markdown section when last-line counts are not present', () => {
    const without = {
      ...ACCURACY,
      models: ACCURACY.models.map((model) => ({
        ...model,
        rows: model.rows.map((row) => ({ ...row, lastLineCorrect: undefined })),
      })),
    };
    expect(hasLastLineScores(without)).toBe(false);
    expect(lastLineMarkdown(without, shortModelName)).toEqual([]);
    const withoutPairs = { ...ACCURACY, models: ACCURACY.models.map((model) => ({ ...model, pairedLastLine: undefined })) };
    expect(hasLastLineScores(withoutPairs)).toBe(false);
  });
});
