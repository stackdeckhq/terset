import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { estimateInputTokens } from './formats.ts';
import type { Prompt } from './formats.ts';
import type { Response } from './schema.ts';

export class SubscriptionTurnError extends Error {}

export const NO_TOOLS_INSTRUCTION = 'Do NOT use any tools, shell commands, or files. Answer ONLY from the prompt text.';

export function subscriptionPrompt(prompt: Prompt): string {
  return [NO_TOOLS_INSTRUCTION, prompt.system, prompt.user].join('\n\n');
}

export function estimateSubscriptionInputTokens(prompt: Prompt): number {
  return estimateInputTokens({ system: '', user: subscriptionPrompt(prompt) });
}

export const usageSchema = z.object({ output_tokens: z.number().int().positive() });

const names = { agy: 'Antigravity', claude: 'Claude' };
type Command = keyof typeof names;

export function providerFailure(command: Command, detail: string): SubscriptionTurnError {
  const name = names[command];
  if (/\b429\b|rate[ _-]limit|usage[ _-]limit|too many requests|resource_exhausted/i.test(detail)) {
    return new SubscriptionTurnError(`${name} rate limit`);
  }
  if (/\b401\b|no_credential|unauth|authentication|login|log in|not logged in|sign in/i.test(detail)) {
    return new SubscriptionTurnError(`${name} subscription authentication failed`);
  }
  return new SubscriptionTurnError(`${name} process or turn failed`);
}

export function parseJson(command: Command, text: string): unknown {
  try { return JSON.parse(text) as unknown; }
  catch { throw new SubscriptionTurnError(`${names[command]} returned invalid JSON`); }
}

// Only the CLI's stored login is available. Never forward API keys or provider overrides.
function environment(): NodeJS.ProcessEnv {
  const { PATH, HOME, TMPDIR, LANG, LC_ALL, USER } = process.env;
  return { PATH, HOME, TMPDIR, LANG, LC_ALL, USER };
}

export async function cliVersion(command: Command): Promise<string> {
  const { stdout } = await promisify(execFile)(command, ['--version'], { env: environment(), timeout: 10_000 });
  const version = /^(\d+\.\d+\.\d+(?:-[\w.-]+)?)(?: \(Claude Code\))?$/.exec(stdout.trim())?.[1];
  if (!version) throw new SubscriptionTurnError(`${names[command]} returned an invalid CLI version`);
  return version;
}

export function executeTurn(command: Command, args: string[], cwd: string, stdin: string,
  parse: (stdout: string) => Response): Promise<Response> {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, { cwd, env: environment(), timeout: 120_000, maxBuffer: 1_048_576 },
      (error, stdout, stderr) => {
        try {
          if (error) throw providerFailure(command, stderr + '\n' + stdout);
          resolve(parse(stdout));
        } catch (failure) {
          reject(failure instanceof SubscriptionTurnError ? failure : new SubscriptionTurnError('Invalid subscription response'));
        }
      });
    child.stdin?.on('error', () => { /* Startup failures reach the exit callback. */ });
    child.stdin?.end(stdin, 'utf8');
  });
}
