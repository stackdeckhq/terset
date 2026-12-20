import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { Client } from './clients.ts';
import { estimateSubscriptionInputTokens as estimateCodexInputTokens, subscriptionPrompt as codexPrompt, SubscriptionTurnError } from './subscription.ts';
import type { Prompt } from './formats.ts';
import type { CodexCollection, Response } from './schema.ts';

const REASONING_EFFORT = 'low';
const eventSchema = z.looseObject({ type: z.string() });
const usageSchema = z.object({ output_tokens: z.number().int().positive() });

export class CodexTurnError extends SubscriptionTurnError {}
export { codexPrompt, estimateCodexInputTokens };

function providerFailure(detail: string): CodexTurnError {
  if (/\b429\b|rate limit|usage limit|too many requests/i.test(detail)) {
    return new CodexTurnError('Codex rate limit');
  }
  if (/\b401\b|unauthorized|authentication|login|log in|not logged in|sign in/i.test(detail)) {
    return new CodexTurnError('Codex subscription authentication failed');
  }
  return new CodexTurnError('Codex process or turn failed');
}

export function parseCodexTurn(stdout: string, prompt: Prompt): Response {
  let phase: 'new' | 'thread' | 'turn' | 'done' = 'new';
  let text: string | undefined;
  let outputTokens: number | undefined;
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue;
    let value: unknown;
    try { value = JSON.parse(line); }
    catch { throw new CodexTurnError('Codex returned invalid JSON'); }
    const event = eventSchema.safeParse(value);
    if (!event.success) throw new CodexTurnError('Codex returned an invalid event');
    const data = event.data;
    switch (data.type) {
      case 'thread.started':
        if (phase !== 'new') throw new CodexTurnError('Codex returned an unexpected thread start');
        phase = 'thread';
        break;
      case 'turn.started':
        if (phase !== 'thread') throw new CodexTurnError('Codex returned an unexpected turn start');
        phase = 'turn';
        break;
      case 'item.started':
      case 'item.updated':
      case 'item.completed': {
        const item = eventSchema.safeParse(data.item);
        if (phase === 'thread' && data.type === 'item.completed' && item.success
          && item.data.type === 'error' && typeof item.data.message === 'string' && /deprecated/i.test(item.data.message)) {
          break;
        }
        // Allow only the two item types a tool-free answer can produce.
        if (!item.success || !['reasoning', 'agent_message'].includes(item.data.type)) {
          throw new CodexTurnError('Codex tool activity or unknown item type');
        }
        if (phase !== 'turn') throw new CodexTurnError('Codex returned an item outside the turn');
        if (data.type === 'item.completed' && item.data.type === 'agent_message') {
          if (text !== undefined) throw new CodexTurnError('Codex returned multiple answers');
          if (typeof item.data.text !== 'string' || !item.data.text.trim()) {
            throw new CodexTurnError('Codex returned an empty or invalid answer');
          }
          text = item.data.text;
        }
        break;
      }
      case 'turn.completed': {
        if (phase !== 'turn') throw new CodexTurnError('Codex returned an unexpected turn completion');
        const usage = usageSchema.safeParse(data.usage);
        if (!usage.success) throw new CodexTurnError('Codex returned invalid usage');
        outputTokens = usage.data.output_tokens;
        phase = 'done';
        break;
      }
      case 'error':
      case 'turn.failed':
        throw providerFailure(line);
      default:
        throw new CodexTurnError('Codex returned an unexpected event');
    }
  }
  if (phase !== 'done' || text === undefined || outputTokens === undefined) {
    throw new CodexTurnError('Codex returned an incomplete turn');
  }
  return { text, inputTokens: estimateCodexInputTokens(prompt), outputTokens, toolInvocations: 0 };
}

function codexEnvironment(): NodeJS.ProcessEnv {
  // The CLI uses its standard stored ChatGPT login. Do not pass through API
  // keys, provider overrides, or the parent harness's auth configuration.
  const { PATH, HOME, TMPDIR, LANG, LC_ALL } = process.env;
  return { PATH, HOME, TMPDIR, LANG, LC_ALL };
}

export async function codexCollection(): Promise<CodexCollection> {
  const { stdout } = await promisify(execFile)('codex', ['--version'], { env: codexEnvironment(), timeout: 10_000 });
  const version = /^codex-cli (\d+\.\d+\.\d+(?:-[\w.-]+)?)$/.exec(stdout.trim())?.[1];
  if (version === undefined) throw new CodexTurnError('Codex returned an invalid CLI version');
  return { transport: 'codex-cli-subscription', version, reasoningEffort: REASONING_EFFORT,
    inputTokens: 'o200k_base-submitted-prompt', outputTokens: 'codex-turn-usage', toolPolicy: 'reject-any-tool-event' };
}

export function codexClient(options: { maxOutputTokens: number; cwd: string }): Client {
  z.number().int().positive().parse(options.maxOutputTokens);
  return {
    maxOutputTokens: options.maxOutputTokens,
    ask(model, prompt) {
      if (model.api !== 'openai') throw new CodexTurnError('Codex mode requires an OpenAI model');
      const args = ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only', '--ephemeral',
        '--disable', 'shell_tool', '--disable', 'hooks',
        '-c', 'features.plugins=false', '-c', 'agents.enabled=false', '-c', 'approval_policy="never"',
        '-c', 'web_search="disabled"', '-c', 'mcp_servers={}',
        '-c', `model_reasoning_effort="${REASONING_EFFORT}"`,
        '-c', 'service_tier="default"', '-c', 'project_doc_max_bytes=0', '-m', model.id, '-'];
      return new Promise<Response>((resolve, reject) => {
        const child = execFile('codex', args, {
          cwd: options.cwd, env: codexEnvironment(), timeout: 120_000, maxBuffer: 1_048_576,
        }, (error, stdout, stderr) => {
          try {
            if (error && !stdout.trim()) throw providerFailure(stderr);
            const answer = parseCodexTurn(stdout, prompt);
            if (error) throw providerFailure(stderr);
            resolve(answer);
          } catch (failure) {
            reject(failure instanceof CodexTurnError ? failure : new CodexTurnError('Codex response could not be validated'));
          }
        });
        child.stdin?.on('error', () => { /* The exit callback reports startup failures. */ });
        child.stdin?.end(codexPrompt(prompt), 'utf8');
      });
    },
  };
}
