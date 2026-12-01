import { z } from 'zod';
import { WRITE_PROFILE_FORMS } from './accuracy-ids.ts';
import { REAL_ACCURACY_MODELS } from './real-accuracy-schema.ts';

const Count = z.number().int().nonnegative();
const Score = z.strictObject({
  /** Tasks whose answer read back as exactly the expected records. */
  exact: Count,
  outputTokens: Count.positive(),
});

export const WriteProfileFileSchema = z.strictObject({
  runId: z.string().min(1),
  runOn: z.iso.date(),
  publishedPath: z.string().startsWith('bench/published/'),
  /** The folder with the frozen tasks and their freeze record. */
  tasksPath: z.literal('bench/data/output-3'),
  tasks: z.literal(60),
  /** The record shapes, each the first part of a task id. */
  shapes: z.array(z.string().min(1)).length(6),
  /** The record counts per set, smallest first. */
  recordCounts: z.array(Count.positive()).min(1),
  perCallMaxOutputTokens: z.literal(8192),
  calls: Count.positive(),
  failedCalls: z.literal(0),
  models: z.array(z.strictObject({
    id: z.enum(REAL_ACCURACY_MODELS),
    scores: z.strictObject({ json: Score, toon: Score, profile: Score }),
  })).length(REAL_ACCURACY_MODELS.length),
}).refine((file) => file.calls === file.tasks * WRITE_PROFILE_FORMS.length * file.models.length, 'Every model must answer every task in every form')
  .refine((file) => file.models.every(({ scores }) => WRITE_PROFILE_FORMS.every((form) => scores[form].exact <= file.tasks)), 'No form can get more tasks right than there are');

export type WriteProfileFile = z.infer<typeof WriteProfileFileSchema>;
export type WriteProfileForm = (typeof WRITE_PROFILE_FORMS)[number];
