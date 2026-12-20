import { z } from 'zod';
import type { Client } from './clients.ts';
import type { Prompt } from './formats.ts';
import type { ClaudeCollection, Response } from './schema.ts';
import { cliVersion, estimateSubscriptionInputTokens, executeTurn, parseJson, providerFailure, subscriptionPrompt,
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

export async function claudeCollection(): Promise<ClaudeCollection> {
  return { transport: 'claude-cli-subscription', version: await cliVersion('claude'), reasoningEffort: 'low',
    inputTokens: 'o200k_base-submitted-prompt', outputTokens: 'claude-turn-usage', toolPolicy: 'tools-disabled' };
}

export function claudeClient(options: { maxOutputTokens: number; cwd: string }): Client {
  return {
    maxOutputTokens: z.number().int().positive().parse(options.maxOutputTokens),
    ask(model, prompt) {
      if (model.api !== 'anthropic') throw new SubscriptionTurnError('Claude requires an Anthropic model');
      return executeTurn('claude', ['-p', '--model', model.id, '--tools', '', '--disable-slash-commands',
        '--no-session-persistence', '--output-format', 'json', '--effort', 'low'], options.cwd,
      subscriptionPrompt(prompt), stdout => parseClaudeTurn(stdout, prompt));
    },
  };
}
