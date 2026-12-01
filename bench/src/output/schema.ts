import { z } from 'zod';

export const ARMS = ['json', 'toon', 'terset', 'rows'] as const;
export const armSchema = z.enum([...ARMS, 'profile']);
export type Arm = z.infer<typeof armSchema>;
export const ROUND_ONE_ARMS = ['json', 'terset', 'rows'] satisfies readonly Arm[];
export const ROUND_THREE_ARMS = ['json', 'toon', 'profile'] satisfies readonly Arm[];
export const TOON_DECODE_OPTIONS = { strict: false };
export const roundSchema = z.enum(['1', '2', '3']);
export type Round = z.infer<typeof roundSchema>;
export const MODEL_IDS = ['claude-opus-5-5', 'gpt-6.2-sol'] as const;
export const OUTPUT_CAP = 8192;
export const TASK_COUNT = 60;
export const MAX_EXTRA_MISSES = 1;
export const MIN_TOKEN_SAVINGS_PERCENT = 20;
export const PASS_RULE = 'On each model, rows may miss at most one more task than JSON out of 60 on exact match, and rows must use at least 20% fewer output tokens than JSON.';
export const WIN_RULE = 'On each model, Terset may have no more exact misses than JSON and no more than TOON out of 60, and Terset must use fewer output tokens than JSON and fewer than TOON.';
export const PROFILE_WIN_RULE = `On each model, the write profile may have no more exact misses than JSON and no more than TOON out of ${TASK_COUNT}, and the write profile must use fewer output tokens than JSON and fewer than TOON.`;

const columnSchema = z.object({
  path: z.string().regex(/^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)?$/),
  type: z.enum(['string', 'number', 'boolean']),
});
export type Column = z.infer<typeof columnSchema>;
export const recordsSchema = z.array(z.record(z.string(), z.json()));
export type Records = z.infer<typeof recordsSchema>;
export const outputTaskSchema = z.object({
  id: z.string().min(1),
  columns: z.array(columnSchema).min(1),
  input: z.string().min(1),
  records: recordsSchema.min(1),
}).strict();
export type OutputTask = z.infer<typeof outputTaskSchema>;
