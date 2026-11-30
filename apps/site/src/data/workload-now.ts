// The opening of /workload: the default format on both real files, from the offline counts in
// real-data.json, and its model answers on the weather file, from the Terset 1.5 weather run.
// A claim the data no longer supports throws instead of printing.
import { formatCount } from './bench.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { WEATHER_15_ACCURACY } from './weather-accuracy.ts';
import type { WeatherAccuracyFile } from './weather-accuracy.ts';
import { WORKLOAD_MODEL_NAMES, WORKLOAD_TERSET_FORMAT, listPhrase } from './workload.ts';

export const WORKLOAD_NOW_TITLE = `Terset ${DEFAULT_FORMAT} on both files`;

/**
 * "With Terset 1.5, Claude Opus 5.5 answered 200 of 200 weather questions and GPT 6.2 Sol answered 199 of 200."
 * Throws unless the run used the default format.
 */
function weatherScoreLine(weather: WeatherAccuracyFile): string {
  if (weather.tersetFormat !== DEFAULT_FORMAT) throw new Error(`The weather run used Terset ${weather.tersetFormat}, not the default Terset ${DEFAULT_FORMAT}`);
  const total = formatCount(weather.questions);
  const parts = weather.models.map(({ id, scores }, index) => {
    const name = WORKLOAD_MODEL_NAMES[id];
    const score = `${formatCount(scores.terset.correct)} of ${total}`;
    return index === 0 ? `${name} answered ${score} weather questions` : `${name} answered ${score}`;
  });
  return `With Terset ${DEFAULT_FORMAT}, ${listPhrase(parts)}.`;
}

/** The /benchmark and benchmark.md line before the link to /workload. */
export const REAL_RUNS_LINE = `${weatherScoreLine(WEATHER_15_ACCURACY)} Earlier runs with Terset ${WORKLOAD_TERSET_FORMAT} covered both files.`;

/**
 * The page lead: the default format is the smallest on both files, and its scores on the weather file.
 * Throws unless there are two files, the default Terset text is smaller than compact JSON and TOON
 * on each, and the weather run used the default format.
 */
export function workloadLead(real: RealData, weather: WeatherAccuracyFile): readonly string[] {
  if (real.files.length !== 2) throw new Error(`The lead says both files; there are ${String(real.files.length)}`);
  for (const file of real.files) {
    if (file.terset >= file.json || file.terset >= file.toon) throw new Error(`Terset ${DEFAULT_FORMAT} is not the smallest on ${file.name}; the lead says it is`);
  }
  return [
    `Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files.`,
    weatherScoreLine(weather),
  ];
}

/** What the counts in the opening section are. */
export function workloadNowIntro(real: RealData): string {
  return `Each whole file, counted with ${real.tokenizer}, with no question and no instructions:`;
}
