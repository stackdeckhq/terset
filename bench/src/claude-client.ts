import { z } from 'zod';
import type { Client } from './clients.ts';
import type { Prompt } from './formats.ts';
import type { ClaudeCollection, ClaudeReasoningEffort, Response } from './schema.ts';
import { claudeReasoningEffortSchema } from './schema.ts';
import { cliVersion, estimateSubscriptionInputTokens, executeTurn, NO_TOOLS_INSTRUCTION, parseJson, providerFailure,
  SubscriptionTurnError, usageSchema } from './subscription.ts';

const resultSchema = z.object({
  type: z.literal('result'), is_error: z.literal(false), num_turns: z.literal(1),
  result: z.string().regex(/\S/), usage: usageSchema, api_error: z.null().optional(),
});

export function parseClaudeTurn(stdout: string, prompt: Prompt): Response {
  const value = parseJson('claude', stdout);
  const result = resultSchema.safeParse(value);
  if (!result.success) {
    if (value && typeof value === 'object' && ('api_error' in value || ('is_error' in value && value.is_error === true))) {
      throw providerFailure('claude', stdout);
    }
    throw new SubscriptionTurnError('Claude returned an invalid result');
  }
  return { text: result.data.result, inputTokens: estimateSubscriptionInputTokens(prompt),
    outputTokens: result.data.usage.output_tokens, toolInvocations: 0 };
}

export async function claudeCollection(reasoningEffort: ClaudeReasoningEffort = 'low'): Promise<ClaudeCollection> {
  const effort = claudeReasoningEffortSchema.parse(reasoningEffort);
  return { transport: 'claude-cli-subscription', version: await cliVersion('claude'), reasoningEffort: effort,
    inputTokens: 'o200k_base-submitted-prompt', outputTokens: 'claude-turn-usage', toolPolicy: 'tools-disabled' };
}

/** Build isolated Claude CLI args so user CLAUDE.md, hooks, plugins, and MCP servers never leak into benchmark turns. */
export function claudeArgs(modelId: string, prompt: Prompt, reasoningEffort: ClaudeReasoningEffort = 'low'): string[] {
  const effort = claudeReasoningEffortSchema.parse(reasoningEffort);
  return [
    '-p', '--model', modelId, '--tools', '', '--disable-slash-commands',
    '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config',
    '--system-prompt', [NO_TOOLS_INSTRUCTION, prompt.system].join('\n\n'),
    '--output-format', 'json', '--effort', effort,
  ];
}

export function claudeClient(options: { maxOutputTokens: number; cwd: string; reasoningEffort?: ClaudeReasoningEffort }): Client {
  const effort = claudeReasoningEffortSchema.parse(options.reasoningEffort ?? 'low');
  return {
    maxOutputTokens: z.number().int().positive().parse(options.maxOutputTokens),
    ask(model, prompt) {
      if (model.api !== 'anthropic') throw new SubscriptionTurnError('Claude requires an Anthropic model');
      return executeTurn('claude', claudeArgs(model.id, prompt, effort), options.cwd,
        prompt.user, stdout => parseClaudeTurn(stdout, prompt));
    },
  };
}
