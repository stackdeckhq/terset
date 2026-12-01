import raw from './write-profile-results.json' with { type: 'json' };
import type { WriteProfileFile } from './write-profile-schema.ts';

export type { WriteProfileFile };

/** The generator and data-check.ts validate the file without loading zod in the browser. */
export const WRITE_PROFILE_RUN = raw as WriteProfileFile;
