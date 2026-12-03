import raw from './read-back-results.json' with { type: 'json' };
import type { ReadBackFile } from './read-back-schema.ts';

export type { ReadBackFile };

/** The generator and data-check.ts validate the file without loading zod in the browser. */
export const READ_BACK_RUN = raw as ReadBackFile;
