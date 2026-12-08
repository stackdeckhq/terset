import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encode as encodeToon } from '@toon-format/toon';
import { z } from 'zod';
import { loadSuite } from '../data.ts';
import { jsonRootSchema } from '../schema.ts';
import type { JsonRoot } from '../schema.ts';
import { CANDIDATES, decodeCandidate, encodeCandidate } from './candidates.ts';
import type { Candidate } from './candidates.ts';
import { loadMisses } from './misses.ts';
import { countTokens, wireTokens } from './tokens.ts';

interface Input {
  suite: string;
  name: string;
  data: JsonRoot;
}

const headlinesSchema = z.object({ cases: z.array(z.object({ name: z.string(), data: jsonRootSchema })).length(11) });
const SUITES = [
  { id: 'toon', label: 'accuracy', count: 8 },
  { id: 'health', label: 'health', count: 6 },
  { id: 'real', label: 'real-suite', count: 2 },
  { id: 'mixed-rows', label: 'mixed-rows', count: 1 },
] as const;

export function loadInputs(): Input[] {
  const headlineFile = new URL('../../../apps/site/src/data/count-cases.json', import.meta.url);
  const { cases } = headlinesSchema.parse(JSON.parse(readFileSync(headlineFile, 'utf8')) as unknown);
  const inputs = cases.map(item => ({ ...item, suite: 'headline' }));
  for (const { id, label, count } of SUITES) {
    // The other accuracy records are deliberate corruption cases, so they
    // cannot serve as lossless encodings of their undamaged source data.
    const datasets = loadSuite(id).datasets.filter(dataset => dataset.corruption === undefined);
    if (datasets.length !== count) throw new Error(`Expected ${count} clean ${label} inputs`);
    for (const { name, data } of datasets) inputs.push({ suite: label, name, data });
  }
  return inputs;
}

interface Measurement {
  suite: string;
  input: string;
  candidate: Candidate;
  dataTokens: number;
  ruleTokens: number;
  tokens: number;
  toonBest: number;
  compactJson: number;
  deltaToon: number;
  deltaJson: number;
  deltaBaseline: number;
  changedData: boolean;
  roundTrip: 'pass';
}

export function measure(inputs = loadInputs()): Measurement[] {
  return inputs.flatMap(({ suite, name, data }) => {
    const base = encodeCandidate(data, 'baseline');
    const baselineTokens = wireTokens(base);
    const toonBest = Math.min(countTokens(encodeToon(data)), countTokens(encodeToon(data, { delimiter: '\t' })));
    const compactJson = countTokens(JSON.stringify(data));
    return CANDIDATES.map(candidate => {
      const wire = encodeCandidate(data, candidate, base);
      try {
        assert.deepStrictEqual(decodeCandidate(wire.text, candidate), data);
      } catch (error) {
        throw new Error(`Round-trip failed for ${candidate} on ${suite}/${name}`, { cause: error });
      }
      const dataTokens = countTokens(wire.text);
      const ruleTokens = countTokens(wire.rules);
      const tokens = dataTokens + ruleTokens;
      return {
        suite, input: name, candidate, dataTokens, ruleTokens, tokens, toonBest, compactJson,
        deltaToon: tokens - toonBest, deltaJson: tokens - compactJson, deltaBaseline: tokens - baselineTokens,
        changedData: wire.text !== base.text, roundTrip: 'pass',
      };
    });
  });
}

export function summarize(rows: Measurement[]) {
  const groups = new Map<string, Measurement[]>();
  for (const row of rows) {
    for (const suite of ['all', row.suite]) {
      const key = suite + '\t' + row.candidate;
      const group = groups.get(key) ?? [];
      group.push(row);
      groups.set(key, group);
    }
  }
  return Array.from(groups, ([key, group]) => {
    const [suite, candidate] = key.split('\t');
    const sum = (column: 'tokens' | 'toonBest' | 'compactJson' | 'deltaToon' | 'deltaJson' | 'deltaBaseline') =>
      group.reduce((total, row) => total + row[column], 0);
    return {
      suite, candidate, inputs: group.length, changedData: group.filter(row => row.changedData).length,
      tokens: sum('tokens'), toonBest: sum('toonBest'), compactJson: sum('compactJson'),
      deltaToon: sum('deltaToon'), deltaJson: sum('deltaJson'), deltaBaseline: sum('deltaBaseline'),
      lossless: `${group.length}/${group.length}`,
    };
  });
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--details' && arg !== '--json') || args.length > 1) {
    throw new Error('Usage: node bench/src/ablation/run.ts [--details | --json]');
  }
  const rows = measure();
  const summary = summarize(rows);
  const { misses, outputTokens } = loadMisses();
  if (args.includes('--json')) {
    console.log(JSON.stringify({ tokenizer: 'o200k_base', summary, rows, misses, outputTokens }, null, 2));
    return;
  }
  console.log('o200k_base payload + fitted rules. TOON best = min(comma, tab) payload. JSON = compact payload.');
  console.log('Deltas are candidate minus comparator. Shared prompts and per-question hints are excluded.');
  console.table(summary);
  console.log(`Strict lossless round-trips: ${rows.length}/${rows.length}`);
  if (args.includes('--details')) console.table(rows);
  console.log('Published output tokens across 244 questions per model');
  console.table(outputTokens);
  console.log('Ten published Terset misses and candidate hypotheses');
  for (const { model, questionId, dataset, expected, outputTokens: out, observation, candidates } of misses) {
    console.log(`${model} ${questionId} (${dataset}, expected ${expected}, ${out} output tokens)`);
    console.log(`  ${observation} Try ${candidates.join(', ')}.`);
  }
}

if (import.meta.main) main();
