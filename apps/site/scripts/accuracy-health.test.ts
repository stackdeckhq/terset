import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { HEALTH_ACCURACY, healthAccuracyLines, healthAccuracyMethod, healthAccuracyRows } from '../src/data/health-accuracy.ts';
import { HEALTH_ACCURACY_OUTPUT, healthAccuracyText } from './accuracy-health.ts';

it('keeps the health accuracy data in sync with the published run', () => {
  expect(readFileSync(HEALTH_ACCURACY_OUTPUT, 'utf8')).toBe(healthAccuracyText());
});

it('states the health result from the data and never calls the formats equal', () => {
  const lines = healthAccuracyLines(HEALTH_ACCURACY);
  expect(lines).toHaveLength(3);
  expect(lines[0]).toContain('Terset got 117 right, compact JSON 120 and TOON 120.');
  expect(lines[1]).toContain('That does not prove the formats are equally accurate');
  const text = [...lines, healthAccuracyMethod(HEALTH_ACCURACY)].join(' ');
  expect(text).not.toMatch(/\b(better|improves?|more accurate|same accuracy|as accurate|no difference|tied?)\b/iu);
  expect(text).not.toMatch(/[–—]/u);
});

it('says how the health answers were run, counted and priced', () => {
  const method = healthAccuracyMethod(HEALTH_ACCURACY);
  expect(method).toContain('Codex CLI subscription with zero tool invocations');
  expect(method).toContain('exact o200k_base counts of the submitted prompt, without the CLI harness context');
  expect(method).toContain('Output tokens are as Codex reported them.');
  expect(method).toContain('public API list price');
});

it('puts Terset first in the health accuracy table', () => {
  expect(healthAccuracyRows(HEALTH_ACCURACY).map((row) => row[0])).toEqual(['Terset', 'Compact JSON', 'TOON']);
});
