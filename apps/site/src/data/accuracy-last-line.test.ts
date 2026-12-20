import { describe, expect, it } from 'vitest';
import { ACCURACY, shortModelName } from './accuracy.ts';
import { LAST_LINE_HEAD, LAST_LINE_NOTE, LAST_LINE_README_NOTE, hasLastLineScores, lastLineMarkdown, lastLineTableRows } from './accuracy-last-line.ts';

describe('secondary final-line scoring table', () => {
  it('renders strict and final-line scores for every published model and format', () => {
    expect(hasLastLineScores(ACCURACY)).toBe(true);
    expect(LAST_LINE_HEAD).toEqual(['Model', 'Terset', 'Compact JSON', 'Pretty JSON', 'TOON']);
    const rows = lastLineTableRows(ACCURACY, shortModelName);
    expect(rows).toEqual([
      ['Sol', '240 -> 240', '239 -> 239', '238 -> 238', '240 -> 240'],
      ['Helium', '242 -> 242', '240 -> 240', '240 -> 240', '243 -> 243'],
      ['Opus', '217 -> 241', '236 -> 239', '239 -> 241', '237 -> 243'],
      ['Sonnet', '227 -> 238', '234 -> 240', '234 -> 240', '233 -> 243'],
      ['Haiku', '202 -> 216', '201 -> 204', '189 -> 201', '170 -> 197'],
      ['Terra', '225 -> 225', '235 -> 235', '231 -> 231', '230 -> 230'],
      ['Luna', '148 -> 148', '162 -> 162', '164 -> 164', '163 -> 163'],
    ]);
    const md = lastLineMarkdown(ACCURACY, shortModelName).join('\n');
    expect(md).toContain('### Secondary check: final-line scoring');
    expect(md).toContain('| Opus | 217 -> 241 | 236 -> 239 | 239 -> 241 | 237 -> 243 |');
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
  });
});
