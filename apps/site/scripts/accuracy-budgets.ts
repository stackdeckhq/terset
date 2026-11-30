import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { encode as encodeToon } from '@toon-format/toon';
import { encode as tokenize } from 'gpt-tokenizer/encoding/o200k_base';
import { loadSuite } from '../../../bench/src/data.ts';
import { encode, primerFor } from '../../../bench/src/formats.ts';
import type { Dataset } from '../../../bench/src/schema.ts';
import { BudgetsAccuracyFileSchema } from '../src/data/budgets-accuracy-schema.ts';
import { REAL_ACCURACY_FORMATS, REAL_ACCURACY_MODELS } from '../src/data/real-accuracy-schema.ts';
import { FROZEN_RUN_OUTPUT_CAP, equalField, pairedPoints, readFrozenRun, runScores, scoreForFormat } from './accuracy-runs.ts';
import type { FrozenRunSource } from './accuracy-runs.ts';

const PUBLISHED = 'bench/published/2026-11-29';
const TERSET_FORMAT = '1.5';
const TOKENIZER = 'o200k_base';
export const BUDGETS_ACCURACY_OUTPUT = new URL('../src/data/budgets-accuracy-results.json', import.meta.url);

export const BUDGETS_PUBLISHED_RUNS = {
  withRules: {
    path: `${PUBLISHED}/budgets-15-rules-8k.json`, models: REAL_ACCURACY_MODELS,
    formats: REAL_ACCURACY_FORMATS, tersetFormat: TERSET_FORMAT, tersetRules: 'on',
  },
  withoutRules: {
    path: `${PUBLISHED}/budgets-15-norules-8k.json`, models: REAL_ACCURACY_MODELS,
    formats: ['terset'], tersetFormat: TERSET_FORMAT, tersetRules: 'off',
  },
} as const satisfies Record<string, FrozenRunSource>;

/** Count each budget once, with no question, shared prompt, or API framing. */
function offlineTokens(data: Dataset['data']) {
  const terset = encode('terset', data, TERSET_FORMAT);
  const rules = primerFor('terset', terset);
  const count = (text: string): number => tokenize(text).length;
  return {
    'json-compact': count(encode('json-compact', data)),
    toon: Math.min(count(encode('toon', data)), count(encodeToon(data, { delimiter: '\t' }))),
    'terset-rules': count(terset) + count(rules),
    'terset-no-rules': count(terset),
  };
}

export function budgetsAccuracyText(): string {
  const suite = loadSuite('budgets');
  const withRules = readFrozenRun(BUDGETS_PUBLISHED_RUNS.withRules, suite);
  const withoutRules = readFrozenRun(BUDGETS_PUBLISHED_RUNS.withoutRules, suite);
  equalField(withRules.run.models, withoutRules.run.models, 'budgets model settings');
  equalField(withRules.run.encoders, withoutRules.run.encoders, 'budgets encoder versions');
  equalField(withRules.run.inputReservation, withoutRules.run.inputReservation, 'budgets input reservation');

  const datasets = suite.datasets.map(({ name, data }) => ({
    name,
    questions: suite.questions.filter((question) => question.dataset === name).length,
    offlineTokens: offlineTokens(data),
  }));
  const sum = (format: keyof ReturnType<typeof offlineTokens>): number =>
    datasets.reduce((total, entry) => total + entry.offlineTokens[format], 0);
  const models = REAL_ACCURACY_MODELS.map((id) => {
    const model = withRules.run.models.find((entry) => entry.id === id);
    if (model === undefined) throw new Error(`Missing budget model ${id}`);
    const scores = (dataset = 'ALL') => {
      const primary = runScores(withRules.run, model, BUDGETS_PUBLISHED_RUNS.withRules.formats, dataset);
      const secondary = runScores(withoutRules.run, model, BUDGETS_PUBLISHED_RUNS.withoutRules.formats, dataset);
      return {
        'json-compact': scoreForFormat(primary, 'json-compact'),
        toon: scoreForFormat(primary, 'toon'),
        'terset-rules': scoreForFormat(primary, 'terset'),
        'terset-no-rules': scoreForFormat(secondary, 'terset'),
      };
    };

    return {
      id,
      scores: scores(),
      datasetScores: datasets.map(({ name }) => {
        const result = scores(name);
        return { dataset: name, correct: {
          'json-compact': result['json-compact'].correct,
          toon: result.toon.correct,
          'terset-rules': result['terset-rules'].correct,
          'terset-no-rules': result['terset-no-rules'].correct,
        } };
      }),
      paired: pairedPoints(withRules.run.rows, id, REAL_ACCURACY_FORMATS),
    };
  });

  const data = BudgetsAccuracyFileSchema.parse({
    suite: suite.name,
    tersetFormat: TERSET_FORMAT,
    questions: suite.questions.length,
    perCallMaxOutputTokens: FROZEN_RUN_OUTPUT_CAP,
    publishedRuns: { withRules: withRules.runLink, withoutRules: withoutRules.runLink },
    datasets,
    offlineTokenizer: TOKENIZER,
    offlineTokenTotals: {
      'json-compact': sum('json-compact'),
      toon: sum('toon'),
      'terset-rules': sum('terset-rules'),
      'terset-no-rules': sum('terset-no-rules'),
    },
    models,
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(BUDGETS_ACCURACY_OUTPUT, budgetsAccuracyText());
  console.log('Updated the budgets accuracy comparison.');
}
