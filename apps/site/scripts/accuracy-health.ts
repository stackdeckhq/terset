// Recompute the Health MCP accuracy run from its saved answer rows.
// The run answered through the Codex CLI with no tools; readFrozenRun checks every row
// against the frozen health questions before any number is used.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { loadSuite } from '../../../bench/src/data.ts';
import { HEALTH_ACCURACY_FORMATS, HealthAccuracyFileSchema } from '../src/data/health-accuracy-schema.ts';
import type { HealthAccuracyFormat } from '../src/data/health-accuracy-schema.ts';
import { REAL_ACCURACY_FORMATS } from '../src/data/real-accuracy-schema.ts';
import { equalField, pairedPoints, readFrozenRun, runScores } from './accuracy-runs.ts';
import type { FrozenRunSource, RunScore } from './accuracy-runs.ts';

export const HEALTH_ACCURACY_OUTPUT = new URL('../src/data/health-accuracy-results.json', import.meta.url);

/** The one published Health MCP run, with the display name of the model it holds. */
export const HEALTH_PUBLISHED_RUNS = [
  {
    path: 'bench/published/2026-12-09/health17-sol-2026-12-09.json',
    models: ['gpt-6.2-sol'], modelName: 'GPT 6.2 Sol',
    formats: REAL_ACCURACY_FORMATS, tersetFormat: '1.7', tersetRules: 'on',
    mode: 'codex', outputCap: 2048,
  },
] as const satisfies readonly (FrozenRunSource & { readonly modelName: string })[];

export function healthAccuracyText(): string {
  const [source] = HEALTH_PUBLISHED_RUNS;
  const suite = loadSuite('health');
  const { run, runLink } = readFrozenRun(source, suite);
  const [model] = run.models;
  if (model === undefined || run.models.length !== 1) throw new Error(`${run.runId}: expected one model`);
  equalField(model.id, source.models[0], `${run.runId} model`);

  const byFormat = (scores: readonly RunScore[]) => Object.fromEntries(HEALTH_ACCURACY_FORMATS.map((format) => {
    const found = scores.find((entry) => entry.format === format);
    if (found === undefined) throw new Error(`${run.runId}: missing ${format} score`);
    const { correct, total, low, high, inputTokens, outputTokens, totalCost } = found;
    return [format, { correct, total, low, high, inputTokens, outputTokens, totalCost }];
  })) as Record<HealthAccuracyFormat, Omit<RunScore, 'format'>>;

  const data = HealthAccuracyFileSchema.parse({
    suite: suite.name,
    tersetFormat: run.tersetFormat,
    questions: suite.questions.length,
    perCallMaxOutputTokens: run.budgets.perCallMaxOutputTokens,
    inputTokensFrom: 'o200k_base',
    publishedRun: runLink,
    model: {
      id: model.id, name: source.modelName,
      inputPerMillion: model.price.inputPerMillion,
      outputPerMillion: model.price.outputPerMillion,
      priceReadOn: model.price.dateRead,
    },
    scores: byFormat(runScores(run, model, source.formats)),
    datasetScores: suite.datasets.map(({ name }) => {
      const scores = byFormat(runScores(run, model, source.formats, name));
      return {
        dataset: name,
        questions: suite.questions.filter((question) => question.dataset === name).length,
        correct: Object.fromEntries(HEALTH_ACCURACY_FORMATS.map((format) => [format, scores[format].correct])),
      };
    }),
    paired: pairedPoints(run.rows, model.id, source.formats),
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(HEALTH_ACCURACY_OUTPUT, healthAccuracyText());
  console.log('Updated the Health MCP accuracy data.');
}
