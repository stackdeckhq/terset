// The Health MCP accuracy run: one model answering the 120 frozen health questions in
// Terset, compact JSON and TOON. `pnpm accuracy` writes health-accuracy-results.json from
// the published run; data-check.ts validates it at build time.
import raw from './health-accuracy-results.json' with { type: 'json' };
import { FORMAT_LABELS, INPUT_TOKENS_LINES, TERSET_REFERENCE, costLessCell, countWord, percent, usd } from './accuracy.ts';
import { formatCount } from './bench.ts';
import { HEALTH } from './health.ts';
import { HEALTH_ACCURACY_FORMATS } from './accuracy-ids.ts';
import type { HealthAccuracyFile } from './health-accuracy-schema.ts';
import { REPO_URL } from './site.ts';

/** The generator validates the file without loading the schema in the browser. */
export const HEALTH_ACCURACY = raw as HealthAccuracyFile;

export const HEALTH_ACCURACY_TABLE_HEAD = ['Format', 'Correct', '95% interval', 'Input tokens', 'Cost', 'Terset costs less by'] as const;

/** One row per format, Terset first. */
export function healthAccuracyRows(file: HealthAccuracyFile): readonly (readonly string[])[] {
  const terset = file.scores.terset;
  return HEALTH_ACCURACY_FORMATS.map((format) => {
    const row = file.scores[format];
    return [
      FORMAT_LABELS[format],
      `${formatCount(row.correct)} of ${formatCount(row.total)}`,
      `${percent(row.low)} to ${percent(row.high)}`,
      formatCount(row.inputTokens),
      usd(row.totalCost),
      format === 'terset' ? TERSET_REFERENCE : costLessCell(row.totalCost, terset.totalCost),
    ];
  });
}

/** The payload name the health table uses for a dataset id. */
function payloadName(dataset: string): string {
  const found = HEALTH.cases.find((item) => item.id === dataset);
  if (found === undefined) throw new Error(`No health payload named ${dataset}`);
  return found.name;
}

function missLine(file: HealthAccuracyFile): string {
  const misses = file.datasetScores.filter(({ questions, correct }) => correct.terset < questions);
  if (misses.length === 0) return 'Terset answered every question right.';
  const missed = misses.reduce((sum, { questions, correct }) => sum + questions - correct.terset, 0);
  const names = misses.map(({ dataset }) => `"${payloadName(dataset)}"`).join(' and ');
  return `Terset missed ${questions(missed)}, all on the ${misses.length === 1 ? 'payload' : 'payloads'} ${names}.`;
}

function questions(count: number): string {
  return `${countWord(count)} question${count === 1 ? '' : 's'}`;
}

function pairedLine(file: HealthAccuracyFile): string {
  return file.paired
    .map((item) => {
      const tersetPart = item.tersetOnly === 0 ? 'and Terset on none.' : `and Terset on ${questions(item.tersetOnly)} it missed.`;
      return `${FORMAT_LABELS[item.comparisonFormat]} was right on ${questions(item.otherOnly)} Terset missed, ${tersetPart}`;
    })
    .join(' ');
}

/** What the run found, in plain words. The copy never calls the scores equal: overlap does not prove that. */
export function healthAccuracyLines(file: HealthAccuracyFile): readonly string[] {
  const { terset, 'json-compact': json, toon } = file.scores;
  const rows = HEALTH_ACCURACY_FORMATS.map((format) => file.scores[format]);
  const overlap = Math.max(...rows.map((row) => row.low)) <= Math.min(...rows.map((row) => row.high));
  const fewer = (base: number): string => percent(1 - terset.inputTokens / base);
  return [
    `${file.model.name} answered the ${formatCount(file.questions)} frozen health questions once in each format, on ${file.publishedRun.runOn}. Terset got ${formatCount(terset.correct)} right, compact JSON ${formatCount(json.correct)} and TOON ${formatCount(toon.correct)}. ${missLine(file)}`,
    `${pairedLine(file)} ${overlap ? 'The 95% intervals overlap. That does not prove the formats are equally accurate: one run is too small to tell.' : 'The 95% intervals do not overlap.'}`,
    `Terset sent ${fewer(json.inputTokens)} fewer input tokens than compact JSON and ${fewer(toon.inputTokens)} fewer than TOON. It cost ${usd(terset.totalCost)}, against ${usd(json.totalCost)} and ${usd(toon.totalCost)}.`,
  ];
}

/** How the run was made, in one paragraph. Inline Markdown: links. */
export function healthAccuracyMethod(file: HealthAccuracyFile): string {
  const { publishedPath, runOn } = file.publishedRun;
  return [
    `Terset ${file.tersetFormat} with a rules line for each text. Answers ran through the Codex CLI subscription with zero tool invocations, up to ${formatCount(file.perCallMaxOutputTokens)} output tokens each, scored by fixed rules with no model judge.`,
    INPUT_TOKENS_LINES[file.inputTokensFrom],
    `Cost is at public API list price, read on ${file.model.priceReadOn}. Every answer and its score: [${runOn}](${REPO_URL}/tree/main/${publishedPath}).`,
  ].join(' ');
}
