import { z } from 'zod';

export const ARMS = ['json', 'toon', 'terset', 'rows'] as const;
export const armSchema = z.enum([...ARMS, 'profile']);
export type Arm = z.infer<typeof armSchema>;
// Round four turns the test around. Each arm names the format the model reads,
// and every arm answers in JSON. The frozen round-three generator types its
// prompts by Arm, so these arms keep a type of their own.
export const READ_ARMS = ['read-json', 'read-toon', 'read-terset', 'read-terset-omit'] as const;
export const readArmSchema = z.enum(READ_ARMS);
export type ReadArm = z.infer<typeof readArmSchema>;
export function isReadArm(arm: Arm | ReadArm): arm is ReadArm {
  return readArmSchema.safeParse(arm).success;
}
export const ROUND_ONE_ARMS = ['json', 'terset', 'rows'] satisfies readonly Arm[];
export const ROUND_THREE_ARMS = ['json', 'toon', 'profile'] satisfies readonly Arm[];
export const TOON_DECODE_OPTIONS = { strict: false };
export const roundSchema = z.enum(['1', '2', '3']);
export type Round = z.infer<typeof roundSchema>;
// The frozen generators build rounds one to three only. Round four has its
// own generator in read-back.ts, so only the runner accepts it.
export const READ_ROUND = '4';
export const runRoundSchema = z.enum([...roundSchema.options, READ_ROUND]);
export type RunRound = z.infer<typeof runRoundSchema>;
export const MODEL_IDS = ['claude-opus-5-5', 'gpt-6.2-sol'] as const;
// Round four was approved for this one model.
export const READ_MODEL_IDS = ['gpt-6.2-sol'] as const;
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
// A round-four task has no sentences. Each arm encodes the records itself.
export const readTaskSchema = outputTaskSchema.omit({ input: true });
export type ReadTask = z.infer<typeof readTaskSchema>;

const cellStateSchema = z.enum(['absent', 'empty', 'null', 'value']);
export type CellState = z.infer<typeof cellStateSchema>;
export const CELL_STATES = cellStateSchema.options;
const cellCount = z.number().int().nonnegative();
const cellRow = z.object({ absent: cellCount, empty: cellCount, null: cellCount, value: cellCount }).strict();
/**
 * What each expected cell became in the answer. `from.absent.empty` counts
 * missing keys the answer wrote as "". `valueChanged` counts values that stayed
 * values but differ. `extraKeys` counts keys the task never had.
 */
export const cellCountsSchema = z.object({
  from: z.object({ absent: cellRow, empty: cellRow, null: cellRow, value: cellRow }).strict(),
  valueChanged: cellCount,
  extraKeys: cellCount,
}).strict();
export type CellCounts = z.infer<typeof cellCountsSchema>;
