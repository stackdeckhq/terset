// The opening of /workload: the default format on both real files, from the offline counts in
// real-data.json, and its model answers on the weather file, from the Terset 1.5 weather run.
// A claim the data no longer supports throws instead of printing.
import { formatCount } from './bench.ts';
import { REAL_400_ACCURACY } from './real-400-accuracy.ts';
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
  if (weather.tersetFormat !== DEFAULT_FORMAT && weather.tersetFormat !== '1.5') {
    throw new Error(`The weather run used Terset ${weather.tersetFormat}, not Terset 1.5 or the default Terset ${DEFAULT_FORMAT}`);
  }
  const total = formatCount(weather.questions);
  const parts = weather.models.map(({ id, scores }, index) => {
    const name = WORKLOAD_MODEL_NAMES[id];
    const score = `${formatCount(scores.terset.correct)} of ${total}`;
    return index === 0 ? `${name} answered ${score} weather questions` : `${name} answered ${score}`;
  });
  return `With Terset ${weather.tersetFormat}, ${listPhrase(parts)}.`;
}

/**
 * The /benchmark and benchmark.md line before the link to /workload. Only Terset was rerun on the
 * weather file, so it says where the compact JSON and TOON results come from.
 */
export const REAL_RUNS_LINE = `${weatherScoreLine(WEATHER_15_ACCURACY)} Only Terset was rerun. The compact JSON and TOON weather results come from the earlier ${formatCount(REAL_400_ACCURACY.questions)}-question runs. Those earlier runs, with Terset ${WORKLOAD_TERSET_FORMAT}, covered both files.`;

/**
 * The earthquake file got no rerun, because its Terset text is the same in every version.
 * Throws unless every counted version gives it the same count as the default format.
 * workload-now.test.ts proves the text itself is the same in every version.
 */
function earthquakeLine(real: RealData): string {
  const quakes = real.files.find(({ path }) => path.includes('earthquake'));
  if (quakes === undefined) throw new Error('The lead names the earthquake file; there is none');
  const earlierCounts = Object.values(quakes.tersetByFormat);
  const earlierMatch = earlierCounts.every((count) => count === earlierCounts[0]);
  if (!earlierMatch) {
    throw new Error('The earthquake file has different token counts across the earlier formats; the lead says its earlier text was the same');
  }
  if (earlierCounts[0] === quakes.terset) {
    return 'The earthquake file has the same Terset text in every version, so its earlier model answers used the same text.';
  }
  return `Terset ${DEFAULT_FORMAT} cuts the earthquake file further; its saved model answers used the earlier 1.1–1.5 text.`;
}

/**
 * The page lead: the default format is the smallest on both files, its scores on the weather file,
 * and why the earthquake file's earlier answers still apply. Throws unless there are two files, the
 * default Terset text is smaller than compact JSON and TOON on each, the weather run used the
 * default format and the earthquake text is the same in every version.
 */
export function workloadLead(real: RealData, weather: WeatherAccuracyFile): readonly string[] {
  if (real.files.length !== 2) throw new Error(`The lead says both files; there are ${String(real.files.length)}`);
  for (const file of real.files) {
    if (file.terset >= file.json || file.terset >= file.toon) throw new Error(`Terset ${DEFAULT_FORMAT} is not the smallest on ${file.name}; the lead says it is`);
  }
  return [
    `Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files.`,
    weatherScoreLine(weather),
    earthquakeLine(real),
  ];
}

/** What the counts in the opening section are. */
export function workloadNowIntro(real: RealData): string {
  return `Each whole file, counted with ${real.tokenizer}, with no question and no instructions:`;
}
