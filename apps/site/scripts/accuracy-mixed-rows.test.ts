import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MIXED_ROWS_ACCURACY_OUTPUT, MIXED_ROWS_PUBLISHED_RUNS, mixedRowsAccuracyText } from './accuracy-mixed-rows.ts';
import { readFrozenRun } from './accuracy-runs.ts';
import { loadSuite } from '../../../bench/src/data.ts';
import { MixedRowsAccuracyFileSchema } from '../src/data/mixed-rows-accuracy-schema.ts';

describe('mixed-rows accuracy data', () => {
  it('keeps the site data byte-identical to a rebuild from the five published runs', () => {
    expect(readFileSync(MIXED_ROWS_ACCURACY_OUTPUT, 'utf8')).toBe(mixedRowsAccuracyText());
  });

  it('describes the frozen log and question set', () => {
    const file = MixedRowsAccuracyFileSchema.parse(JSON.parse(mixedRowsAccuracyText()));
    expect([file.suite, file.dataset, file.questions, file.countQuestions, file.listQuestions]).toEqual(['mixed-rows', 'deploy-log', 200, 100, 100]);
    expect([file.logRows, file.deployEvents, file.shiftChanges, file.notes]).toEqual([100, 88, 8, 4]);
    expect(file.perCallMaxOutputTokens).toBe(8192);
  });

  it('matches the answer counts, reported input tokens and list-price costs of every run', () => {
    const file = MixedRowsAccuracyFileSchema.parse(JSON.parse(mixedRowsAccuracyText()));
    expect(file.models.map(({ id, price }) => [id, price.inputPerMillion, price.outputPerMillion])).toEqual([
      ['claude-opus-5-5', 4, 20],
      ['gpt-6.2-sol', 2, 10],
    ]);
    expect(file.models.map(({ scores }) => Object.entries(scores).map(([format, { correct, inputTokens, totalCost }]) =>
      [format, correct, inputTokens, Number(totalCost.toFixed(4))]))).toEqual([
      [['json-compact', 198, 2_109_669, 9.647], ['toon', 196, 1_957_069, 8.9561], ['terset-1.2', 200, 1_948_469, 9.0124], ['terset-1.3', 199, 1_367_869, 6.7439], ['terset-1.5', 196, 1_172_869, 5.8364]],
      [['json-compact', 200, 1_378_068, 2.8885], ['toon', 200, 1_567_468, 3.2591], ['terset-1.2', 200, 1_271_868, 2.6756], ['terset-1.3', 199, 958_068, 2.0262], ['terset-1.5', 200, 816_468, 1.7647]],
    ]);
  });

  it('pairs Terset 1.3 with each other format by question id', () => {
    const file = MixedRowsAccuracyFileSchema.parse(JSON.parse(mixedRowsAccuracyText()));
    expect(file.models.map(({ paired }) => paired.map(({ comparisonFormat, total, tersetOnly, otherOnly }) =>
      [comparisonFormat, total, tersetOnly, otherOnly]))).toEqual([
      [['json-compact', 200, 2, 1], ['toon', 200, 4, 1], ['terset-1.2', 200, 0, 1]],
      [['json-compact', 200, 0, 1], ['toon', 200, 0, 1], ['terset-1.2', 200, 0, 1]],
    ]);
    expect(file.models.flatMap(({ paired }) => paired.map(({ pValue }) => Number(pValue.toFixed(3))))).toEqual([1, 0.375, 1, 1, 1, 1]);
  });

  it('pairs Terset 1.5 against the earlier formats on all frozen questions', () => {
    const file = MixedRowsAccuracyFileSchema.parse(JSON.parse(mixedRowsAccuracyText()));
    expect(file.models.map(({ paired15 }) => paired15.map(({ comparisonFormat, total, tersetOnly, otherOnly }) =>
      [comparisonFormat, total, tersetOnly, otherOnly]))).toEqual([
      [['json-compact', 200, 2, 4], ['toon', 200, 4, 4], ['terset-1.2', 200, 0, 4], ['terset-1.3', 200, 1, 4]],
      [['json-compact', 200, 0, 0], ['toon', 200, 0, 0], ['terset-1.2', 200, 0, 0], ['terset-1.3', 200, 1, 0]],
    ]);
    expect(file.models.map(({ scores }) => scores['terset-1.5'].outputTokens)).toEqual([57_244, 13_178]);
  });

  it('links each model to the earlier runs and the shared 1.5 run', () => {
    const file = MixedRowsAccuracyFileSchema.parse(JSON.parse(mixedRowsAccuracyText()));
    expect(file.models.map(({ runs }) => [runs['1.2'].runId, runs['1.3'].runId, runs['1.5'].runId])).toEqual([
      ['mixed-rows-opus-2026-11-29', 'mixed-rows-13-opus-2026-11-29', 'deploy-log-15-rules'],
      ['mixed-rows-sol-2026-11-29', 'mixed-rows-13-sol-2026-11-29', 'deploy-log-15-rules'],
    ]);
    expect(MIXED_ROWS_PUBLISHED_RUNS.map(({ path }) => path)).toEqual([
      'bench/published/2026-11-29/mixed-rows-opus-2026-11-29.json',
      'bench/published/2026-11-29/mixed-rows-13-opus-2026-11-29.json',
      'bench/published/2026-11-29/mixed-rows-sol-2026-11-29.json',
      'bench/published/2026-11-29/mixed-rows-13-sol-2026-11-29.json',
      'bench/published/2026-11-29/deploy-log-15-rules.json',
    ]);
  });

  it('refuses a run whose answer no longer matches its score, and a run with another Terset format', () => {
    const suite = loadSuite('mixed-rows');
    const [source] = MIXED_ROWS_PUBLISHED_RUNS;
    if (source === undefined) throw new Error('No published run');
    const raw = JSON.parse(readFileSync(new URL(`../../../${source.path}`, import.meta.url), 'utf8')) as {
      rows: { correct: boolean }[]; tersetFormat: string;
    };
    const flipped = structuredClone(raw);
    const [row] = flipped.rows;
    if (row === undefined) throw new Error('No row');
    row.correct = !row.correct;
    expect(() => readFrozenRun(source, suite, flipped)).toThrow(/score differs/u);
    const other = structuredClone(raw);
    other.tersetFormat = '1.1';
    expect(() => readFrozenRun(source, suite, other)).toThrow(/Terset format/u);
  });
});
