// Recompute each weather rerun from its saved answer rows and the 1.1 rows of the 400-question runs.
import { loadSuite } from '../../../bench/src/data.ts';
import { pairedComparisons, summarize } from '../../../bench/src/report.ts';
import { REAL_ACCURACY_MODELS } from '../src/data/real-accuracy-schema.ts';
import { WeatherAccuracyFileSchema } from '../src/data/weather-accuracy-schema.ts';
import type { WeatherRerunFormat } from '../src/data/weather-accuracy-schema.ts';
import { REAL_400_PUBLISHED_RUNS, readReal400Run } from './accuracy-real-400.ts';
import { equalField } from './accuracy-runs.ts';

const [OPUS, SOL] = REAL_ACCURACY_MODELS;

/** The committed site data for each rerun. */
export const WEATHER_ACCURACY_OUTPUTS = {
  '1.2': new URL('../src/data/weather-12-accuracy-results.json', import.meta.url),
  '1.5': new URL('../src/data/weather-15-accuracy-results.json', import.meta.url),
} as const satisfies Record<WeatherRerunFormat, URL>;

/** The weather-only run files for each rerun, one per model, in REAL_400_PUBLISHED_RUNS order. */
export const WEATHER_PUBLISHED_RUNS = {
  '1.2': [
    { model: OPUS, path: 'bench/published/2026-11-28/real400-weather12-opus-2026-11-28.json' },
    { model: SOL, path: 'bench/published/2026-11-28/real400-weather12-sol-2026-11-28.json' },
  ],
  '1.5': [
    { model: OPUS, path: 'bench/published/2026-11-30/real400-weather15-opus-2026-11-30.json' },
    { model: SOL, path: 'bench/published/2026-11-30/real400-weather15-sol-2026-11-30.json' },
  ],
} as const satisfies Record<WeatherRerunFormat, readonly { readonly model: string; readonly path: string }[]>;

const DATASET = 'nws-gridpoint';

export function weatherAccuracyText(tersetFormat: WeatherRerunFormat): string {
  const suite = loadSuite('real-400');
  const questions = suite.questions.filter((question) => question.dataset === DATASET);
  const weather = { ...suite, questions };
  const models = WEATHER_PUBLISHED_RUNS[tersetFormat].map((source) => {
    const baseline = REAL_400_PUBLISHED_RUNS.find(({ model }) => model === source.model);
    if (baseline === undefined) throw new Error(`Missing full run for ${source.model}`);
    const older = readReal400Run(baseline, suite);
    const newer = readReal400Run(source, weather, ['terset']);
    equalField(older.run.tersetFormat, '1.1', `${older.run.runId} Terset format`);
    equalField(newer.run.tersetFormat, tersetFormat, `${newer.run.runId} Terset format`);
    equalField(newer.run.models, older.run.models, `${newer.run.runId} model settings`);
    equalField(newer.run.failures.length, 0, `${newer.run.runId} failed calls`);

    const rows = [...newer.run.rows, ...older.run.rows.filter((row) => row.dataset === DATASET).map((row) => ({
      ...row, format: row.format === 'terset' ? 'terset-1.1' as const : row.format,
    }))];
    function score(format: typeof rows[number]['format']) {
      const { correct, total, inputTokens } = summarize(rows.filter((row) => row.format === format));
      if (total !== questions.length) throw new Error(`${source.model} ${format}: expected one answer per weather question`);
      return { correct, inputTokens };
    }
    const scores = {
      'json-compact': score('json-compact'),
      toon: score('toon'),
      'terset-1.1': score('terset-1.1'),
      terset: score('terset'),
    };
    const paired = pairedComparisons(rows, [source.model], ['json-compact', 'toon', 'terset-1.1', 'terset'])
      .map(({ comparisonFormat, total, tersetOnly, otherOnly, gap, interval95, pValue }) => {
        if (gap === null || interval95 === null) throw new Error(`${newer.run.runId}: no paired questions`);
        return {
          comparisonFormat, total, tersetOnly, otherOnly, pValue,
          gapPoints: gap * 100,
          interval95Points: { lower: interval95.lower * 100, upper: interval95.upper * 100 },
          inputTokensFewerPct: (1 - scores.terset.inputTokens / scores[comparisonFormat].inputTokens) * 100,
        };
      });
    const runLink = ({ runId, runOn, publishedPath }: typeof older.publication) => ({ runId, runOn, publishedPath });
    return {
      id: source.model,
      runs: { full: runLink(older.publication), weather: runLink(newer.publication) },
      scores, paired, wrongAnswers: newer.wrongAnswers,
    };
  });
  const data = WeatherAccuracyFileSchema.parse({
    dataset: DATASET, questions: questions.length, perCallMaxOutputTokens: 8192, tersetFormat, models,
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}
