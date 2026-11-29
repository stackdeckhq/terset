import raw from './mixed-rows-accuracy-results.json' with { type: 'json' };
import type { MixedRowsAccuracyFile } from './mixed-rows-accuracy-schema.ts';

export type { MixedRowsAccuracyFile };

/** The generator and data-check.ts validate the file without loading zod in the browser. */
export const MIXED_ROWS_ACCURACY = raw as MixedRowsAccuracyFile;
