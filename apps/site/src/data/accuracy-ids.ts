// The accuracy formats and kinds of data, in the order the site shows them.
// Plain constants with no zod, so browser code can import them. accuracy-schema.ts builds on them.

/** One row per format, Terset first. */
export const ACCURACY_FORMATS = ['terset', 'json-compact', 'json-pretty', 'toon'] as const;

/** The run's data sets, one kind each, in the order the site shows them. The five structure checks come last. */
export const ACCURACY_KINDS = [
  'tabular',
  'analytics',
  'github',
  'event-logs',
  'nested',
  'nested-group',
  'keyed',
  'nested-config',
  'structure-control',
  'structure-truncated',
  'structure-extra-rows',
  'structure-width-mismatch',
  'structure-missing-fields',
] as const;

/** The deploy log formats in the order the site shows them. */
export const MIXED_ROWS_FORMATS = ['json-compact', 'toon', 'terset-1.2', 'terset-1.3', 'terset-1.5'] as const;

export const BUDGETS_FORMATS = ['json-compact', 'toon', 'terset-rules', 'terset-no-rules'] as const;

/** The answer forms of the write profile run, in the order the site shows them. */
export const WRITE_PROFILE_FORMS = ['json', 'toon', 'profile'] as const;

/** The health accuracy formats, Terset first, in the order the site shows them. */
export const HEALTH_ACCURACY_FORMATS = ['terset', 'json-compact', 'toon'] as const;
