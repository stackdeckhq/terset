// What the rules line was tuned on, and which results are not independent checks of it.
// The /benchmark page and /benchmark.md both read these notes.
import { ACCURACY } from './accuracy.ts';
import { formatCount } from './bench.ts';
import { STRESS } from './stress.ts';
import { SWEEP } from './sweep.ts';
import { DEFAULT_FORMAT } from './versions.ts';

/**
 * What the numbers are and are not checked against. /benchmark shows it in the Accuracy method
 * fold, /benchmark.md under the accuracy method; both sit after the sweep and real sections.
 */
export const TUNING_DETAIL = `The rules line was tuned with the ${String(SWEEP.cases.length)} sample case shapes and the TOON question set in view. So they are not independent checks of it. The sweep across ${formatCount(SWEEP.seeds)} seeds draws new data for the same shapes. The stress questions were frozen on ${STRESS.source.referenceDate.slice(0, 10)} before any model call. Misses on those questions shaped the design of named cells, so the stress test is not a held-out check. The Real data section gives offline counts for Terset ${DEFAULT_FORMAT}.`;

/**
 * The short form of TUNING_DETAIL, near the first accuracy result in /benchmark.md: which results
 * had their inputs in view while the rules line was tuned, and which did not. Each fact is one the
 * repo records: the full note above and bench/data/stress/README.md. It names no older Terset run,
 * since benchmark.md shows only the default format.
 */
export const TUNING_NOTE = `The rules line was tuned with the ${String(SWEEP.cases.length)} sample case shapes and the TOON question set behind this ${formatCount(ACCURACY.questions)}-question test in view. So these results are not independent checks of it.`;
