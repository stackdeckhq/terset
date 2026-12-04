import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { datasetSchema, questionSchema, suiteNameSchema } from './schema.ts';
import type { Dataset, Question } from './schema.ts';

export { suiteNameSchema };

export const UPSTREAM_SHA = '22caca377f08d737789a2ca60ab02c425a3aa947';
export const DATA_HASHES = {
  'datasets.json': 'ee0ce056cb7c1cd01fa68d44c343ca72ae2dd1a443b54b82837472771a0c3b7e',
  'questions.json': 'af0121660a4c6a20e4f6b64a4e18b3dde9007799256af5f205fd959a20527b93',
} as const;

export const datasetNameSchema = z.enum([
  'tabular', 'nested', 'analytics', 'github', 'event-logs', 'nested-config',
  'structural-validation-control', 'structural-validation-truncated',
  'structural-validation-extra-rows', 'structural-validation-width-mismatch',
  'structural-validation-missing-fields', 'keyed', 'nested-group',
]);
export const selectedDatasetsSchema = z.array(datasetNameSchema).min(1)
  .refine(names => new Set(names).size === names.length, 'Datasets must be unique');

export type SuiteName = z.infer<typeof suiteNameSchema>;
export const REAL_SOURCE_HASHES = {
  'usgs-earthquakes-all-day.geojson': '7306b59e3a896439a3c57efd6597ac062b8234dd459ebcd1eb4c5fcfc07b5485',
  'nws-gridpoint-lwx-97-71.json': '9ca6b9be09aed19680ae60eb24c6e92e8caac82cd6dfee3af034478482f39158',
} as const;
export interface SuiteRecord {
  name: SuiteName;
  paths: { 'datasets.json': string; 'questions.json': string };
  hashes: Record<keyof typeof DATA_HASHES, string>;
  datasetNames: readonly string[];
  source: { upstreamSha: string }
    | { generatorSource: string; generatorSha256: string; seed: number; referenceDate: string }
    | { generatorSource: string; generatorSha256: string; sourceHashes: typeof REAL_SOURCE_HASHES };
}
export interface Suite extends SuiteRecord { datasets: Dataset[]; questions: Question[] }
const realDatasetPath = '../data/real/suite/datasets.json';
const realDatasetHash = '452a7579e65fe464f61f996a98d363cf26cb9b5510509d31eddc5f110e1527b6';
const realDatasetNames = ['usgs-earthquakes', 'nws-gridpoint'] as const;

function real400Record(name: 'real-400' | 'real-400-pilot', filename: string, questionHash: string): SuiteRecord {
  return {
    name, paths: { 'datasets.json': realDatasetPath, 'questions.json': `../data/real/suite-400/${filename}` },
    hashes: { 'datasets.json': realDatasetHash, 'questions.json': questionHash },
    datasetNames: realDatasetNames,
    source: {
      generatorSource: 'bench/src/real/generate-400.ts',
      generatorSha256: '34e1f3690b3710a9ee0b857c6070558bd2131d4f1b3e0296b56749d3785b3968',
      sourceHashes: REAL_SOURCE_HASHES,
    },
  };
}

export const SUITES: Record<SuiteName, SuiteRecord | null> = {
  toon: { name: 'toon', paths: { 'datasets.json': '../data/datasets.json', 'questions.json': '../data/questions.json' },
    hashes: DATA_HASHES, datasetNames: datasetNameSchema.options, source: { upstreamSha: UPSTREAM_SHA } },
  stress: {
    name: 'stress', paths: { 'datasets.json': '../data/stress/datasets.json', 'questions.json': '../data/stress/questions.json' },
    hashes: {
      'datasets.json': 'a827116f254dcb19483e6326f85ddec07d8721cf1849c4c8a504aa562eb63cab',
      'questions.json': '0a1e63fa6db21cc34bae61a4f6fb56aa7828bedb62854149bfbd041f41aa1c37',
    },
    datasetNames: [
      'scale-500', 'scale-750', 'scale-1000',
      'deep-object-6', 'deep-object-8', 'deep-object-10', 'deep-records-7', 'deep-records-8', 'deep-records-9',
      'messy-sparse', 'messy-states', 'messy-shapes', 'messy-text',
      'damage-control-1', 'damage-control-2', 'damage-control-3', 'damage-control-4', 'damage-control-5',
      'damage-control-6', 'damage-control-7', 'damage-control-8', 'damage-control-9', 'damage-control-10',
      'damage-control-11', 'damage-control-12',
      'damage-end-1', 'damage-end-9', 'damage-end-17',
      'damage-middle-70', 'damage-middle-150', 'damage-middle-220',
      'damage-extra-1', 'damage-extra-3',
      'damage-fields-0', 'damage-fields-150', 'damage-fields-299',
      'damage-duplicate-74', 'damage-duplicate-299',
    ],
    source: { generatorSource: 'bench/src/stress/generate.ts',
      generatorSha256: '36e8782fe7dad303057132ff4ea5e2f85ff1dce4135ba3b3b5fe05be24010cd1',
      seed: 20261117, referenceDate: '2026-11-17T00:00:00.000Z' },
  },
  real: {
    name: 'real', paths: { 'datasets.json': realDatasetPath, 'questions.json': '../data/real/suite/questions.json' },
    hashes: {
      'datasets.json': realDatasetHash,
      'questions.json': 'a43dc5e2423f5a14c3caed102c7e1fe680e50eb24ee335b90aecc189466e2889',
    },
    datasetNames: realDatasetNames,
    source: {
      generatorSource: 'bench/src/real/generate.ts',
      generatorSha256: 'c09f85fe3e3d685292a38500881c469c9c1b9bd627354f5f4dba7b8eaaf099db',
      sourceHashes: REAL_SOURCE_HASHES,
    },
  },
  'real-400': real400Record('real-400', 'questions.json', '1d479996a56e0c2defbedceab2ae69bee4aebd442ed73edda9ef1381c6224d08'),
  'real-400-pilot': real400Record('real-400-pilot', 'pilot.json', 'e8d5216a21593f7d2fbd68c91f45ad59baa75f6f73b4c0a0f60b38bbe6aaf47c'),
  'mixed-rows': {
    name: 'mixed-rows',
    paths: { 'datasets.json': '../data/mixed-rows/datasets.json', 'questions.json': '../data/mixed-rows/questions.json' },
    hashes: {
      'datasets.json': 'f840372df146fd09e6af3446594ea48cd3f49fa46a754246efcf53799e572265',
      'questions.json': 'a099a49d1b88034b925bb71e013b246efd3130b8813405b0e72a536abdb2ff00',
    },
    datasetNames: ['deploy-log'],
    source: {
      generatorSource: 'bench/src/mixed-rows/generate.ts',
      generatorSha256: '383558dc9249660d6a651e40b2563eb2e16c104497d1150c325debfa0270295a',
      seed: 20261128, referenceDate: '2026-11-28T00:00:00.000Z',
    },
  },
  budgets: {
    name: 'budgets',
    paths: { 'datasets.json': '../data/budgets/datasets.json', 'questions.json': '../data/budgets/questions.json' },
    hashes: {
      'datasets.json': '834f06372d609fb69c44980851fbc73d3439b435ff9b0ee22a9d500be63f6082',
      'questions.json': 'b3aa659f0c53cc2ef4dea094c4cec334a315b8d826848ddbe7959699a2268050',
    },
    datasetNames: [
      'budget-uniform-80', 'budget-uniform-300', 'budget-notes', 'budget-fringe', 'budget-small-accounts', 'budget-payments',
    ],
    source: {
      generatorSource: 'bench/src/budgets/generate.ts',
      generatorSha256: 'b45c00662e17c16db928903a787689899666e55f76aa6537aaed238711597d24',
      seed: 20261129, referenceDate: '2026-11-29T00:00:00.000Z',
    },
  },
  health: {
    name: 'health',
    paths: { 'datasets.json': '../data/health/datasets.json', 'questions.json': '../data/health/questions.json' },
    hashes: {
      'datasets.json': '7a6be9a2a5b224c35b773a5dbf6ff178070fbf0be5298da7e5aa0765355e07b5',
      'questions.json': '65bfda54cd3edeb03d7bb912c4ff0b1eac9ce68f5a7b1762d76802620eb5b64d',
    },
    datasetNames: [
      'health-daily-30d', 'health-daily-90d',
      'health-metric-30d', 'health-metric-90d',
      'health-measurements-30d', 'health-measurements-90d',
    ],
    source: {
      generatorSource: 'bench/src/health/generate.ts',
      generatorSha256: '7de0f6d57800f4874f9693a4c62bb767e521c479ce6d95d6eac6b7efcdd50862',
      seed: 20261204, referenceDate: '2026-12-04T00:00:00.000Z',
    },
  },
};
export class SuiteUnavailableError extends Error {
  constructor() { super('Stress suite is not frozen. Run the stress freeze step before selecting it.'); }
}

export function loadSuite(name: SuiteName = 'toon'): Suite {
  const record = SUITES[name];
  if (!record) throw new SuiteUnavailableError();
  const read = (file: keyof typeof DATA_HASHES): unknown => {
    const bytes = readFileSync(new URL(record.paths[file], import.meta.url));
    if (hash(bytes) !== record.hashes[file]) throw new Error(`Frozen input hash mismatch: ${file}`);
    return JSON.parse(bytes.toString('utf8')) as unknown;
  };
  const datasets = z.array(datasetSchema).parse(read('datasets.json'));
  const questions = z.array(questionSchema).parse(read('questions.json'));
  if (new Set(datasets.map(d => d.name)).size !== datasets.length
    || new Set(questions.map(q => q.id)).size !== questions.length
    || datasets.length !== record.datasetNames.length
    || datasets.some(d => !record.datasetNames.includes(d.name))
    || questions.some(q => !datasets.some(d => d.name === q.dataset))) {
    throw new Error('Frozen input ids must be unique and dataset references must exist');
  }
  return { ...record, datasets, questions };
}

export function hash(text: string | Buffer): string {
  return createHash('sha256').update(text).digest('hex');
}

export function readFrozen(name: keyof typeof DATA_HASHES): unknown {
  const bytes = readFileSync(new URL(`../data/${name}`, import.meta.url));
  if (hash(bytes) !== DATA_HASHES[name]) throw new Error(`Frozen input hash mismatch: ${name}`);
  return JSON.parse(bytes.toString('utf8')) as unknown;
}

export const DATASETS = z.array(datasetSchema).parse(readFrozen('datasets.json'));
export const QUESTIONS = z.array(questionSchema).parse(readFrozen('questions.json'));
if (new Set(DATASETS.map(d => d.name)).size !== DATASETS.length
  || new Set(QUESTIONS.map(q => q.id)).size !== QUESTIONS.length
  || QUESTIONS.some(q => !DATASETS.some(d => d.name === q.dataset))) {
  throw new Error('Frozen input ids must be unique and dataset references must exist');
}

// Sort by a stable hash, then restore upstream order in the selected subset.
export function selectQuestions(limit?: number, datasets?: readonly string[], suite: Suite = loadSuite()): Question[] {
  const selected = datasets ?? suite.datasetNames;
  if (!selected.length || new Set(selected).size !== selected.length || selected.some(name => !suite.datasetNames.includes(name))) {
    throw new Error('Datasets must be unique names in the selected suite');
  }
  const names = new Set(selected);
  const questions = suite.questions.filter(question => names.has(question.dataset));
  if (limit === undefined) return questions;
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('limit must be a positive integer');
  const ids = new Set(suite.datasets.flatMap(dataset => suite.questions
    .filter(q => q.dataset === dataset.name)
    .sort((a, b) => hash(a.id).localeCompare(hash(b.id)))
    .slice(0, limit).map(q => q.id)));
  return questions.filter(q => ids.has(q.id));
}
