import { expect, it } from 'vitest';
import { z } from 'zod';
import { decode, encode } from '../formats.ts';
import { datasetSchema, questionSchema } from '../schema.ts';
import { score } from '../scoring.ts';
import { generateHealth } from './generate.ts';

it('generates six deterministic health datasets and 120 valid questions', () => {
  const suite = generateHealth();
  expect(generateHealth()).toEqual(suite);
  const datasets = z.array(datasetSchema).parse(suite.datasets);
  const questions = z.array(questionSchema).parse(suite.questions);
  expect(datasets.map(dataset => dataset.name)).toEqual([
    'health-daily-30d', 'health-daily-90d',
    'health-metric-30d', 'health-metric-90d',
    'health-measurements-30d', 'health-measurements-90d',
  ]);
  expect(questions).toHaveLength(120);
  expect(new Set(questions.map(question => question.id)).size).toBe(120);
  for (const dataset of datasets) {
    const forDataset = questions.filter(question => question.dataset === dataset.name);
    expect(forDataset).toHaveLength(20);
    for (const question of forDataset) {
      expect(score(question.groundTruth, question)).toBe(true);
    }
  }
});

it('round-trips every health dataset losslessly in Terset 1.5 and 1.6', () => {
  const { datasets } = generateHealth();
  for (const dataset of datasets) {
    const json = JSON.stringify(dataset.data);
    for (const format of ['1.5', '1.6'] as const) {
      const encoded = encode('terset', dataset.data, format);
      expect(JSON.stringify(decode('terset', encoded))).toBe(json);
    }
  }
});
