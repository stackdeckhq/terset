// The opening of /workload: the default format on both real files, from the offline counts in
// real-data.json. A claim the data no longer supports throws instead of printing.
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';

export const WORKLOAD_NOW_TITLE = `Terset ${DEFAULT_FORMAT} on both files`;

/**
 * The page lead: the default format is the smallest on both files. Throws unless there are two
 * files and the default Terset text is smaller than compact JSON and TOON on each.
 */
export function workloadLead(real: RealData): readonly string[] {
  if (real.files.length !== 2) throw new Error(`The lead says both files; there are ${String(real.files.length)}`);
  for (const file of real.files) {
    if (file.terset >= file.json || file.terset >= file.toon) throw new Error(`Terset ${DEFAULT_FORMAT} is not the smallest on ${file.name}; the lead says it is`);
  }
  return [`Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files: a USGS earthquake feed and a National Weather Service forecast grid.`];
}

/** What the counts in the opening section are. */
export function workloadNowIntro(real: RealData): string {
  return `Each whole file, counted with ${real.tokenizer}, with no question and no instructions:`;
}
