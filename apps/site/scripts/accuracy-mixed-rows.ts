// Recompute the mixed-rows results and pair answers from different runs by question id.
import { z } from 'zod';
import { loadSuite } from '../../../bench/src/data.ts';
import type { Suite } from '../../../bench/src/data.ts';
import { MixedRowsAccuracyFileSchema } from '../src/data/mixed-rows-accuracy-schema.ts';
import { REAL_ACCURACY_FORMATS, REAL_ACCURACY_MODELS } from '../src/data/real-accuracy-schema.ts';
import { FROZEN_RUN_OUTPUT_CAP, equalField, pairedPoints, readFrozenRun, runScores, scoreForFormat } from './accuracy-runs.ts';
import type { FrozenRunSource } from './accuracy-runs.ts';

const PUBLISHED = 'bench/published/2026-11-29';
const DATASET = 'deploy-log';
export const MIXED_ROWS_ACCURACY_OUTPUT = new URL('../src/data/mixed-rows-accuracy-results.json', import.meta.url);

export const MIXED_ROWS_PUBLISHED_RUNS: readonly FrozenRunSource[] = [
  { path: `${PUBLISHED}/mixed-rows-opus-2026-11-29.json`, models: [REAL_ACCURACY_MODELS[0]], tersetFormat: '1.2', tersetRules: 'on', formats: REAL_ACCURACY_FORMATS },
  { path: `${PUBLISHED}/mixed-rows-13-opus-2026-11-29.json`, models: [REAL_ACCURACY_MODELS[0]], tersetFormat: '1.3', tersetRules: 'on', formats: ['terset'] },
  { path: `${PUBLISHED}/mixed-rows-sol-2026-11-29.json`, models: [REAL_ACCURACY_MODELS[1]], tersetFormat: '1.2', tersetRules: 'on', formats: REAL_ACCURACY_FORMATS },
  { path: `${PUBLISHED}/mixed-rows-13-sol-2026-11-29.json`, models: [REAL_ACCURACY_MODELS[1]], tersetFormat: '1.3', tersetRules: 'on', formats: ['terset'] },
  { path: `${PUBLISHED}/deploy-log-15-rules.json`, models: REAL_ACCURACY_MODELS, tersetFormat: '1.5', tersetRules: 'on', formats: ['terset'] },
];

/** The deploy log's rows, counted by kind. */
function logCounts(suite: Suite) {
  const [dataset] = suite.datasets;
  if (dataset?.name !== DATASET || suite.datasets.length !== 1) throw new Error(`${suite.name}: expected only ${DATASET}`);
  const rows = z.strictObject({ deploys: z.array(z.record(z.string(), z.unknown())) }).parse(dataset.data).deploys;
  const count = (key: string): number => rows.filter((row) => key in row).length;
  return { logRows: rows.length, deployEvents: count('event_id'), shiftChanges: count('shift_id'), notes: count('note_id') };
}

export function mixedRowsAccuracyText(): string {
  const suite = loadSuite('mixed-rows');
  const runs = MIXED_ROWS_PUBLISHED_RUNS.map((source) => readFrozenRun(source, suite));
  const models = REAL_ACCURACY_MODELS.map((id) => {
    function forModel(format: '1.2' | '1.3' | '1.5') {
      const found = runs.filter(({ run }) => run.tersetFormat === format && run.models.some((model) => model.id === id));
      const [entry] = found;
      const settings = entry?.run.models.find((model) => model.id === id);
      if (found.length !== 1 || entry === undefined || settings === undefined) throw new Error(`${id}: expected one ${format} run`);
      return { ...entry, settings };
    }

    const v12 = forModel('1.2');
    const v13 = forModel('1.3');
    const v15 = forModel('1.5');
    equalField(v13.run.encoders, v12.run.encoders, `${v13.run.runId} encoder versions`);
    equalField(v15.run.encoders?.['@toon-format/toon'], v12.run.encoders?.['@toon-format/toon'], `${v15.run.runId} TOON version`);
    for (const { run, settings } of [v13, v15]) {
      equalField(settings, v12.settings, `${run.runId} model settings`);
      equalField(run.inputReservation, v12.run.inputReservation, `${run.runId} input reservation`);
    }

    const scores12 = runScores(v12.run, v12.settings, REAL_ACCURACY_FORMATS);
    const scores13 = runScores(v13.run, v13.settings, ['terset']);
    const scores15 = runScores(v15.run, v15.settings, ['terset']);
    const baselineRows = v12.run.rows.map((row) => ({ ...row, format: row.format === 'terset' ? 'terset-1.2' as const : row.format }));
    const paired = pairedPoints([...v13.run.rows, ...baselineRows], id, ['json-compact', 'toon', 'terset-1.2', 'terset']);
    const rows13 = v13.run.rows.map((row) => ({ ...row, format: 'terset-1.3' as const }));
    const paired15 = pairedPoints([...v15.run.rows, ...baselineRows, ...rows13], id, ['json-compact', 'toon', 'terset-1.2', 'terset-1.3', 'terset']);

    const { inputPerMillion, outputPerMillion } = v12.settings.price;
    return {
      id,
      price: { inputPerMillion, outputPerMillion },
      runs: { '1.2': v12.runLink, '1.3': v13.runLink, '1.5': v15.runLink },
      scores: {
        'json-compact': scoreForFormat(scores12, 'json-compact'),
        toon: scoreForFormat(scores12, 'toon'),
        'terset-1.2': scoreForFormat(scores12, 'terset'),
        'terset-1.3': scoreForFormat(scores13, 'terset'),
        'terset-1.5': scoreForFormat(scores15, 'terset'),
      },
      paired,
      paired15,
    };
  });
  const answerTypes = suite.questions.map((question) => question.answerType);
  const data = MixedRowsAccuracyFileSchema.parse({
    suite: suite.name,
    dataset: DATASET,
    questions: suite.questions.length,
    countQuestions: answerTypes.filter((type) => type === 'integer').length,
    listQuestions: answerTypes.filter((type) => type === 'csv-list-ordered').length,
    ...logCounts(suite),
    perCallMaxOutputTokens: FROZEN_RUN_OUTPUT_CAP,
    models,
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}
