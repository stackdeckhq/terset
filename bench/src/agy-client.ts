import { z } from 'zod';
import type { Client } from './clients.ts';
import type { Prompt } from './formats.ts';
import type { AgyCollection, Response } from './schema.ts';
import { cliVersion, estimateSubscriptionInputTokens, executeTurn, parseJson, providerFailure, subscriptionPrompt,
  SubscriptionTurnError, usageSchema } from './subscription.ts';

const eventSchema = z.looseObject({ event: z.string() });
const stepSchema = z.looseObject({ step_type: z.enum(['user_input', 'agent_response', 'thinking', 'thought']) });
const resultSchema = z.object({
  status: z.literal('SUCCESS'), num_turns: z.literal(1), response: z.string().regex(/\S/), usage: usageSchema,
});

export function parseAgyTurn(stdout: string, prompt: Prompt, model?: string): Response {
  let started = false;
  let answer: Response | undefined;
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue;
    const event = eventSchema.safeParse(parseJson('agy', line));
    if (!event.success || answer) throw new SubscriptionTurnError('Antigravity returned an unexpected event');
    const data = event.data;
    if (data.event === 'error') throw providerFailure('agy', line);
    if (data.event === 'init' && !started) {
      const init = z.object({ model: z.string() }).safeParse(data.init);
      if (!init.success || (model && init.data.model !== model)) throw new SubscriptionTurnError('Antigravity returned an unexpected model');
      started = true;
    } else if (data.event === 'step_update' && started) {
      const step = stepSchema.safeParse(data.step_update);
      if (!step.success || Object.keys(step.data).some(key => /tool|execution/i.test(key))) {
        throw new SubscriptionTurnError('Antigravity tool activity or unknown step');
      }
    } else if (data.event === 'result' && started) {
      const result = resultSchema.safeParse(data.result);
      if (!result.success) {
        if (z.object({ status: z.string() }).safeParse(data.result).data?.status !== 'SUCCESS') throw providerFailure('agy', line);
        throw new SubscriptionTurnError('Antigravity returned an invalid result');
      }
      answer = { text: result.data.response, inputTokens: estimateSubscriptionInputTokens(prompt),
        outputTokens: result.data.usage.output_tokens, toolInvocations: 0 };
    } else throw new SubscriptionTurnError('Antigravity tool activity or unexpected event');
  }
  if (!answer) throw new SubscriptionTurnError('Antigravity returned an incomplete turn');
  return answer;
}

export async function agyCollection(): Promise<AgyCollection> {
  return { transport: 'agy-cli-subscription', version: await cliVersion('agy'), reasoningEffort: 'low',
    inputTokens: 'o200k_base-submitted-prompt', outputTokens: 'agy-turn-usage', toolPolicy: 'reject-any-tool-event' };
}

export function agyClient(options: { maxOutputTokens: number; cwd: string }): Client {
  return {
    maxOutputTokens: z.number().int().positive().parse(options.maxOutputTokens),
    ask(model, prompt) {
      if (model.api !== 'google') throw new SubscriptionTurnError('Antigravity requires a Google model');
      return executeTurn('agy', ['--model', model.id, '--output-format', 'stream-json', '--disable-slash-commands',
        '--effort', 'low', `--print=${subscriptionPrompt(prompt)}`], options.cwd, '', stdout => parseAgyTurn(stdout, prompt, model.id));
    },
  };
}
