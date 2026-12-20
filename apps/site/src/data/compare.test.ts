// The /compare copy: every count comes from the data, a claim the data stops backing throws,
// and the page names no model vendor and no product beyond the three formats.
import { describe, expect, it } from 'vitest';
import { ACCURACY } from './accuracy.ts';
import { BUDGETS_ACCURACY } from './budgets-accuracy.ts';
import { budgetsScoreLine } from './budgets.ts';
import {
  COMPARE_FORMATS,
  COMPARE_LEAD,
  COMPARE_SHAPE_LINE,
  COMPARE_TITLE,
  compareInputLine,
  compareIntroLine,
  compareOverlapLine,
  comparePairedLine,
  compareKeepLines,
  compareLabels,
  compareSampleLines,
  compareScoresLine,
  compareTotalsLine,
  compareUnevenLine,
} from './compare.ts';
import type { Counter } from './counters.ts';
import { COMPARE } from './generated.ts';
import { COUNTERS, formatCount } from './numbers.ts';

function o200k(): Counter {
  if (COUNTERS === null) throw new Error('The bench is pending');
  return COUNTERS.o200k;
}

function pageCopy(): readonly string[] {
  const counter = o200k();
  return [
    COMPARE_TITLE,
    COMPARE_LEAD,
    COMPARE_SHAPE_LINE,
    ...COMPARE_FORMATS.flatMap((format) => [format.name, format.about]),
    ...Object.values(compareLabels(COMPARE)),
    ...compareSampleLines(COMPARE),
    compareUnevenLine(counter),
    compareTotalsLine(counter),
    compareIntroLine(ACCURACY),
    compareScoresLine(ACCURACY),
    comparePairedLine(ACCURACY),
    compareOverlapLine(ACCURACY),
    compareInputLine(ACCURACY),
    budgetsScoreLine(BUDGETS_ACCURACY),
    ...compareKeepLines(counter),
  ];
}

describe('compare copy', () => {
  it('reads every count of the side-by-side example from the generated file', () => {
    const labels = compareLabels(COMPARE);
    expect(labels.json).toContain(formatCount(COMPARE.tokens.json));
    expect(labels.toon).toContain(formatCount(COMPARE.tokens.toon));
    expect(labels.toon).toContain(COMPARE.toonForm);
    expect(labels.terset).toContain(formatCount(COMPARE.tokens.terset));
    expect(compareSampleLines(COMPARE)[0]).toContain(`${formatCount(COMPARE.tokens.rules)}-token rules line`);
  });

  it('shows a flat list TOON writes as a table, so TOON is not shown at its worst', () => {
    expect(COMPARE.toon).toMatch(/^products\[\d+\t?\]\{/u);
  });

  it('throws when the rules line is no longer inside the Terset count', () => {
    expect(() => compareSampleLines({ ...COMPARE, tokens: { ...COMPARE.tokens, rules: COMPARE.tokens.terset } })).toThrow(/rules line/u);
  });

  it('throws when Terset stops being under TOON on the uneven sample or in total', () => {
    const counter = o200k();
    const servers = { ...counter.samples.servers, terset: counter.samples.servers.toon };
    expect(() => compareUnevenLine({ ...counter, samples: { ...counter.samples, servers } })).toThrow(/servers sample/u);
    const cases = counter.cases.map((row) => ({ ...row, terset: row.toon + 1 }));
    expect(() => compareTotalsLine({ ...counter, cases })).toThrow(/totals/u);
  });

  it('names no model, no vendor and no dash the copy rules ban', () => {
    for (const line of pageCopy()) {
      expect(line, line).not.toMatch(/claude|anthropic|openai|gemini|gpt|opus|sol\b/iu);
      expect(line, line).not.toMatch(/[–—!]/u);
    }
  });

  it('gives right answers per format in model order without dropping ties or naming models', () => {
    expect(compareScoresLine(ACCURACY)).toBe('Right answers out of 244 on all seven models: Terset 240, 242, 217, 227, 202, 225 and 148, TOON 240, 243, 237, 233, 170, 230 and 163, compact JSON 239, 240, 236, 234, 201, 235 and 162.');
    expect(comparePairedLine(ACCURACY)).toContain('ahead on three models (+1, +2, +1) and behind on four models (-19, -7, -10, -14); smallest exact two-sided McNemar p = 0.0002, unadjusted.');
    expect(comparePairedLine(ACCURACY)).toContain('Seven paired tests. One stays below 0.05 after Holm adjustment.');
    const tied = structuredClone(ACCURACY);
    const second = tied.models[1];
    const first = tied.models[0];
    if (!first || !second) throw new Error('missing models');
    for (const row of second.rows) {
      const match = first.rows.find((item) => item.format === row.format);
      if (match) row.correct = match.correct;
    }
    expect(compareScoresLine(tied)).toContain('Terset 240, 240, 217, 227, 202, 225 and 148');
  });
});
