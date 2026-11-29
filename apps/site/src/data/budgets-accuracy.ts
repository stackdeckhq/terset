import raw from './budgets-accuracy-results.json' with { type: 'json' };
import type { BudgetsAccuracyFile } from './budgets-accuracy-schema.ts';

export type { BudgetsAccuracyFile };

/** The generator validates the file without loading the schema in the browser. */
export const BUDGETS_ACCURACY = raw as BudgetsAccuracyFile;
