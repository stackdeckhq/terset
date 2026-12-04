// The shape of health-data.json: offline token counts for the frozen synthetic
// wearable and health MCP payloads in bench/data/health.
import { z } from 'zod';

const Count = z.number().int().positive();

export const HealthCaseSchema = z.strictObject({
  /** Dataset id from bench/data/health/datasets.json. */
  id: z.string().regex(/^health-[\w-]+$/u),
  /** Plain label for the table. */
  name: z.string().min(1),
  /** Number of records or points in the payload. */
  rows: Count,
  /** Compact JSON, no spaces. The main baseline. */
  json: Count,
  /** JSON.stringify(value, null, 2). */
  jsonPretty: Count,
  /** TOON's best of its comma and tab forms. */
  toon: Count,
  /** TOON with default options only. */
  toonDefault: Count,
  /** Terset data plus its rules line, in the default format. */
  terset: Count,
  /** Same count in Format 1.5 for comparison. */
  terset15: Count,
});

export const HealthDataSchema = z.strictObject({
  tokenizer: z.string().min(1),
  toonVersion: z.string().regex(/^\d+\.\d+\.\d+$/u),
  tersetFormat: z.string().regex(/^\d+\.\d+$/u),
  /** SHA-256 of bench/data/health/datasets.json. */
  datasetsSha256: z.string().regex(/^[0-9a-f]{64}$/u),
  cases: z.array(HealthCaseSchema).min(1),
});

export type HealthCase = z.infer<typeof HealthCaseSchema>;
export type HealthData = z.infer<typeof HealthDataSchema>;
