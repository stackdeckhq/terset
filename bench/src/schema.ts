import { z } from 'zod';

const count = z.number().int().nonnegative();
// Default formats retain the published order.
export const FORMATS = ['json-compact', 'json-pretty', 'toon', 'terset'] as const;
export const formatSchema = z.enum([...FORMATS, 'csv', 'markdown-table']);
export type Format = z.infer<typeof formatSchema>;
export const suiteNameSchema = z.enum(['toon', 'stress', 'real', 'real-400', 'real-400-pilot', 'mixed-rows', 'budgets', 'health']);
export function isPairedAccuracySuite(name: z.infer<typeof suiteNameSchema> | undefined): boolean {
  return name === 'real-400' || name === 'real-400-pilot' || name === 'mixed-rows' || name === 'budgets' || name === 'health';
}
export const selectedFormatsSchema = z.array(formatSchema).min(1)
  .refine(formats => new Set(formats).size === formats.length, 'Formats must be unique');
export const jsonRootSchema = z.union([z.record(z.string(), z.json()), z.array(z.json())]);
export type JsonRoot = z.infer<typeof jsonRootSchema>;
const recordSchema = z.record(z.string(), z.json());
const targetKey = z.string().min(1).optional();
export const corruptionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('control'), targetKey }),
  z.object({ kind: z.literal('truncated'), targetKey, removeRecordCount: count, startIndex: count.optional() }),
  z.object({ kind: z.literal('extra-rows'), targetKey, appendRecords: z.array(recordSchema) }),
  z.object({ kind: z.literal('duplicate-row'), targetKey, targetRecordIndex: count }),
  z.object({ kind: z.enum(['width-mismatch', 'missing-fields']), targetKey, targetRecordIndices: z.array(count), targetFieldName: z.string() }),
]);
export type Corruption = z.infer<typeof corruptionSchema>;
export const datasetSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  data: recordSchema,
  metadata: z.object({ supportsCSV: z.boolean(), structureClass: z.string(), tabularEligibility: z.number() }),
  corruption: corruptionSchema.optional(),
});
export type Dataset = z.infer<typeof datasetSchema>;
export const answerTypeSchema = z.enum(['integer', 'number', 'boolean', 'date', 'string', 'csv-list-ordered', 'csv-list-unordered']);
export const normalizationSchema = z.object({
  tolerance: z.number().nonnegative().optional(),
  caseSensitive: z.boolean().optional(),
  allowCurrency: z.boolean().optional(),
  allowPercent: z.boolean().optional(),
  decimalPlaces: count.optional(),
});
export type Normalization = z.infer<typeof normalizationSchema>;
export const questionSchema = z.object({
  id: z.string().min(1), prompt: z.string().min(1), groundTruth: z.string(),
  type: z.string().min(1), dataset: z.string().min(1),
  answerType: answerTypeSchema.default('string'),
  normalizationOptions: normalizationSchema.optional(),
});
export type Question = z.infer<typeof questionSchema>;
export const modelSchema = z.object({
  id: z.string().min(1), api: z.enum(['anthropic', 'openai', 'google']),
  price: z.object({
    inputPerMillion: z.number().nonnegative(), outputPerMillion: z.number().nonnegative(),
    sourceUrl: z.url(), dateRead: z.iso.date(),
  }).strict(),
  temperature: z.enum(['zero', 'omit']).default('zero'),
  outputTokenParameter: z.enum(['max_tokens', 'max_completion_tokens']).default('max_completion_tokens'),
}).strict();
export type Model = z.infer<typeof modelSchema>;
export const inputReservationSchema = z.object({
  margin: z.number().min(1).default(1.25),
  allowance: count.default(64),
}).strict();
export type InputReservation = z.infer<typeof inputReservationSchema>;
export const configSchema = z.object({
  models: z.array(modelSchema).min(1),
  inputReservation: inputReservationSchema.prefault({}),
}).strict();
export const responseSchema = z.object({
  text: z.string(), inputTokens: count, outputTokens: count,
  cacheCreationInputTokens: count.optional(), cacheReadInputTokens: count.optional(),
  toolInvocations: z.literal(0).optional(),
});
export type Response = z.infer<typeof responseSchema>;
export const rowSchema = responseSchema.extend({
  model: z.string(), format: formatSchema, dataset: z.string(), questionId: z.string(),
  expected: z.string(), correct: z.boolean(),
  reservedInputTokens: count.optional(),
});
export type Row = z.infer<typeof rowSchema>;
export const budgetsSchema = z.object({
  maxCalls: count, maxInputTokens: count, maxOutputTokens: count,
  perCallMaxOutputTokens: z.number().int().positive(),
});
export type Budgets = z.infer<typeof budgetsSchema>;
export const usageSchema = z.object({ calls: count, inputTokens: count, outputTokens: count });
export type Usage = z.infer<typeof usageSchema>;
export const runIdSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
export const failureSchema = z.object({
  model: z.string(), format: formatSchema, dataset: z.string(), questionId: z.string(),
  status: z.enum(['reserved', 'failed']), inputTokens: count, outputTokens: count,
  diagnostic: z.string().optional(),
});
export type Failure = z.infer<typeof failureSchema>;
// Versions of the encoders that built the prompts, read from the installed
// packages. Optional so run files written before this field still parse.
export const encodersSchema = z.object({
  '@toon-format/toon': z.string().min(1), '@stackdeck/terset': z.string().min(1),
}).strict();
export type Encoders = z.infer<typeof encodersSchema>;
/** The Terset format version a run encoded with. Runs without the field predate 1.1 and used 1.0. */
export const tersetFormatSchema = z.enum(['1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7']);
export type TersetFormat = z.infer<typeof tersetFormatSchema>;
// New runs encode with this format. A saved run with no format field resumes with 1.0 (see cli.ts).
export const DEFAULT_TERSET_FORMAT = '1.7' satisfies TersetFormat;
export const tersetRulesSchema = z.enum(['on', 'off']);
export type TersetRules = z.infer<typeof tersetRulesSchema>;
export const codexCollectionSchema = z.object({
  transport: z.literal('codex-cli-subscription'),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/),
  reasoningEffort: z.literal('low'),
  inputTokens: z.literal('o200k_base-submitted-prompt'),
  outputTokens: z.literal('codex-turn-usage'),
  toolPolicy: z.literal('reject-any-tool-event'),
}).strict();
export type CodexCollection = z.infer<typeof codexCollectionSchema>;
export const agyCollectionSchema = codexCollectionSchema.extend({
  transport: z.literal('agy-cli-subscription'), outputTokens: z.literal('agy-turn-usage'),
});
export const claudeReasoningEffortSchema = z.enum(['low', 'medium', 'high']);
export type ClaudeReasoningEffort = z.infer<typeof claudeReasoningEffortSchema>;
export const claudeCollectionSchema = codexCollectionSchema.extend({
  transport: z.literal('claude-cli-subscription'),
  reasoningEffort: claudeReasoningEffortSchema,
  outputTokens: z.literal('claude-turn-usage'),
  toolPolicy: z.literal('tools-disabled'),
});
export type AgyCollection = z.infer<typeof agyCollectionSchema>;
export type ClaudeCollection = z.infer<typeof claudeCollectionSchema>;
export const collectionSchema = z.discriminatedUnion('transport', [codexCollectionSchema, agyCollectionSchema, claudeCollectionSchema]);
export type Collection = z.infer<typeof collectionSchema>;
export const resultSchema = z.object({
  version: z.literal(1), runId: runIdSchema, fingerprint: z.string(),
  suite: suiteNameSchema.optional(),
  encoders: encodersSchema.optional(),
  tersetFormat: tersetFormatSchema.optional(),
  tersetRules: tersetRulesSchema.optional(), // Older runs used rules on.
  mode: z.enum(['fake', 'http', 'codex', 'agy', 'claude']), status: z.enum(['partial', 'complete']),
  collection: collectionSchema.optional(),
  reason: z.string().nullable(), plannedCalls: count, budgets: budgetsSchema,
  budgetUsed: usageSchema, rows: z.array(rowSchema), failures: z.array(failureSchema).default([]),
  inputReservation: inputReservationSchema.optional(),
});
export type Result = z.infer<typeof resultSchema>;
