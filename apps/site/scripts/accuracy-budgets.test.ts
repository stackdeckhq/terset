import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadSuite } from '../../../bench/src/data.ts';
import { BUDGETS_FORMATS } from '../src/data/accuracy-ids.ts';
import { BudgetsAccuracyFileSchema } from '../src/data/budgets-accuracy-schema.ts';
import { BUDGETS_ACCURACY_OUTPUT, BUDGETS_PUBLISHED_RUNS, budgetsAccuracyText } from './accuracy-budgets.ts';
import { readFrozenRun } from './accuracy-runs.ts';

describe('budgets accuracy data', () => {
  const generated = budgetsAccuracyText();
  const file = BudgetsAccuracyFileSchema.parse(JSON.parse(generated));

  it('keeps the committed data byte-identical to a rebuild', () => {
    expect(readFileSync(BUDGETS_ACCURACY_OUTPUT, 'utf8')).toBe(generated);
  });

  it('recomputes scores, tokens and list-price cost by model and format', () => {
    expect(file.models.map(({ scores }) => BUDGETS_FORMATS.map((format) => {
      const { correct, inputTokens, outputTokens, totalCost } = scores[format];
      return [correct, inputTokens, outputTokens, Number(totalCost.toFixed(6))];
    }))).toEqual([
      [[180, 1_331_999, 8_969, 5.507376], [176, 956_279, 7_759, 3.980296], [178, 700_379, 7_853, 2.958576], [179, 688_769, 4_947, 2.854016]],
      [[179, 844_380, 3_162, 1.720380], [180, 740_790, 2_898, 1.51056], [180, 532_530, 3_037, 1.095430], [180, 524_970, 3_005, 1.079990]],
    ]);
  });

  it('pairs the same questions and separately records each budget score', () => {
    expect(file.models.map(({ paired }) => paired.map(({ comparisonFormat, total, tersetOnly, otherOnly, pValue }) =>
      [comparisonFormat, total, tersetOnly, otherOnly, pValue]))).toEqual([
      [['json-compact', 180, 0, 2, 0.5], ['toon', 180, 4, 2, 0.6875]],
      [['json-compact', 180, 1, 0, 1], ['toon', 180, 0, 0, 1]],
    ]);
    expect(file.models.map(({ datasetScores }) => datasetScores.map(({ dataset, correct }) =>
      [dataset, ...BUDGETS_FORMATS.map((format) => correct[format])]))).toEqual([
      [
        ['budget-uniform-80', 30, 29, 30, 30], ['budget-uniform-300', 30, 29, 29, 30],
        ['budget-notes', 30, 29, 30, 30], ['budget-fringe', 30, 30, 30, 30],
        ['budget-small-accounts', 30, 30, 29, 29], ['budget-payments', 30, 29, 30, 30],
      ],
      [
        ['budget-uniform-80', 30, 30, 30, 30], ['budget-uniform-300', 29, 30, 30, 30],
        ['budget-notes', 30, 30, 30, 30], ['budget-fringe', 30, 30, 30, 30],
        ['budget-small-accounts', 30, 30, 30, 30], ['budget-payments', 30, 30, 30, 30],
      ],
    ]);
  });

  it('counts each encoded budget once, with TOON using its shorter delimiter', () => {
    expect(file.offlineTokenizer).toBe('o200k_base');
    expect(file.datasets.map(({ questions, offlineTokens }) =>
      [questions, ...BUDGETS_FORMATS.map((format) => offlineTokens[format])])).toEqual([
      [30, 2_560, 1_850, 1_621, 1_586], [30, 11_006, 7_054, 6_697, 6_662],
      [30, 3_385, 4_477, 2_170, 2_130], [30, 4_141, 5_463, 2_538, 2_488],
      [30, 1_495, 1_310, 953, 913], [30, 4_879, 3_401, 3_152, 3_100],
    ]);
    expect(file.offlineTokenTotals).toEqual({ 'json-compact': 27_466, toon: 23_555, 'terset-rules': 17_131, 'terset-no-rules': 16_879 });
  });

  it('rejects the wrong cap, rules, or a second copy of one model’s answer', () => {
    const suite = loadSuite('budgets');
    const source = BUDGETS_PUBLISHED_RUNS.withoutRules;
    const value = z.looseObject({
      budgets: z.looseObject({ perCallMaxOutputTokens: z.number() }),
      rows: z.array(z.looseObject({ model: z.string(), questionId: z.string() })),
    }).parse(JSON.parse(readFileSync(new URL(`../../../${source.path}`, import.meta.url), 'utf8')));
    expect(() => readFrozenRun(source, suite, { ...value, budgets: { ...value.budgets, perCallMaxOutputTokens: 128 } })).toThrow(/output cap/u);
    expect(() => readFrozenRun(source, suite, { ...value, tersetRules: 'on' })).toThrow(/Terset rules/u);
    const [first, ...rest] = value.rows;
    if (first === undefined) throw new Error('No budget answer');
    const other = rest.find((row) => row.questionId === first.questionId && row.model !== first.model);
    if (other === undefined) throw new Error('No matching answer from the other model');
    expect(() => readFrozenRun(source, suite, { ...value, rows: [other, ...rest] })).toThrow(/question was answered twice/u);
  });
});
