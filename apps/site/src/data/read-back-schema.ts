import { z } from 'zod';

/** The read-back arms: the format the model read. Every arm answered in JSON. */
export const READ_BACK_ARMS = ['read-json', 'read-toon', 'read-terset', 'read-terset-omit'] as const;
export const READ_BACK_MODEL = 'gpt-6.2-sol';

const Count = z.number().int().nonnegative();
/** What the source cells of one kind became in the answers. */
const Became = z.strictObject({ absent: Count, empty: Count, null: Count, value: Count });
const ArmScore = z.strictObject({
  /** Answers that read as a JSON array of objects. */
  parsed: Count,
  /** Record sets written back exactly. */
  exactSets: Count,
  recordsRight: Count,
  inputTokens: Count.positive(),
  outputTokens: Count.positive(),
  cutOff: Count,
  /** Source cells by kind: a missing key, empty text, null or a value. */
  from: z.strictObject({ absent: Became, empty: Became, null: Became, value: Became }),
  /** Values that stayed values but differ from the source. */
  valueChanged: Count,
  /** Keys the source never had. */
  extraKeys: Count,
});

export const ReadBackFileSchema = z.strictObject({
  runId: z.string().min(1),
  runOn: z.iso.date(),
  publishedPath: z.string().startsWith('bench/published/'),
  /** The folder with the frozen tasks and their freeze record. */
  tasksPath: z.literal('bench/data/output-4'),
  tasks: z.literal(60),
  records: Count.positive(),
  /** The record shapes, each the first part of a task id. */
  shapes: z.array(z.string().min(1)).length(6),
  /** The record counts per set, smallest first. */
  recordCounts: z.array(Count.positive()).min(1),
  perCallMaxOutputTokens: z.literal(8192),
  calls: Count.positive(),
  failedCalls: z.literal(0),
  model: z.literal(READ_BACK_MODEL),
  arms: z.strictObject({
    'read-json': ArmScore, 'read-toon': ArmScore, 'read-terset': ArmScore, 'read-terset-omit': ArmScore,
  }),
}).refine((file) => file.calls === file.tasks * READ_BACK_ARMS.length, 'Every arm must answer every task')
  .refine((file) => READ_BACK_ARMS.every((arm) => file.arms[arm].exactSets <= file.tasks && file.arms[arm].recordsRight <= file.records),
    'No arm can get more right than there is');

export type ReadBackFile = z.infer<typeof ReadBackFileSchema>;
