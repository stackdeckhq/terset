// The opening of /workload: the default format on both real files, from the offline counts in
// real-data.json. The model runs further down used earlier formats, so this part has token counts
// only. A claim the counts no longer support throws instead of printing.
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { WORKLOAD_TERSET_FORMAT } from './workload.ts';
import { WEATHER_12_ACCURACY } from './weather-accuracy.ts';

const WEATHER_12_TERSET_FORMAT = WEATHER_12_ACCURACY.tersetFormat;

export const WORKLOAD_NOW_TITLE = `Terset ${DEFAULT_FORMAT} on both files`;

/** The formats the model runs on the real files used: "Terset 1.1 and 1.2". */
const RUN_FORMATS = `Terset ${WORKLOAD_TERSET_FORMAT} and ${WEATHER_12_TERSET_FORMAT}`;

/** The /benchmark line before its link to /workload. */
export const REAL_RUNS_LINE = `In earlier runs with ${RUN_FORMATS}, both models answered questions on these two files.`;

/**
 * The page lead: the default format is the smallest on both files, and the model runs used earlier formats.
 * Throws unless there are two files and the default Terset text is smaller than compact JSON and TOON on each.
 */
export function workloadLead(real: RealData): readonly string[] {
  if (real.files.length !== 2) throw new Error(`The lead says both files; there are ${String(real.files.length)}`);
  for (const file of real.files) {
    if (file.terset >= file.json || file.terset >= file.toon) throw new Error(`Terset ${DEFAULT_FORMAT} is not the smallest on ${file.name}; the lead says it is`);
  }
  return [
    `Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files.`,
    `These are offline token counts. The runs with model answers below used ${RUN_FORMATS}.`,
  ];
}

/** What the counts in the opening section are. */
export function workloadNowIntro(real: RealData): string {
  return `Each whole file, counted with ${real.tokenizer}, with no question and no instructions:`;
}
