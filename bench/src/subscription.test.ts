import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import { main } from './cli.ts';
import { selectQuestions } from './data.ts';
import { readSavedRun } from './runner.ts';

it('accepts a repo-relative config when pnpm runs inside bench', () => {
  const output = execFileSync(process.execPath, ['src/cli.ts', '--dry-run', '--agy', '--config', 'bench/models.agy-helium.json',
    '--datasets', 'nested', '--limit', '1', '--formats', 'terset', '--max-calls', '1', '--max-input-tokens', '100000',
    '--max-output-tokens', '128', '--per-call-max-output-tokens', '128'], { cwd: new URL('../', import.meta.url), encoding: 'utf8' });
  expect(output).toContain('Dry run: no calls made');
});

it.each([
  ['agy', 'agy-helium', 'gemini-helium', 'Antigravity'],
  ['claude', 'claude-sonnet', 'claude-sonnet-5-5', 'Claude Code'],
])('scores and resumes one %s turn in an isolated CLI process', async (mode, config, model, label) => {
  const dir = await mkdtemp(join(tmpdir(), 'terset-subscription-test-'));
  try {
    // A private PATH prevents these tests from reaching a real subscription.
    vi.stubEnv('PATH', dir);
    for (const key of ['ANTHROPIC_API_KEY', 'GOOGLE_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY']) vi.stubEnv(key, 'fixture');
    await writeFile(join(dir, mode), `#!${process.execPath}
const { readFileSync, readdirSync } = require('node:fs');
const assert = require('node:assert/strict');
const args = process.argv.slice(2);
assert(!Object.keys(process.env).some(key => key.endsWith('_API_KEY')));
const agy = ${mode === 'agy'};
if (args[0] === '--version') {
  console.log(agy ? '1.6.0' : '2.1.352 (Claude Code)');
  process.exit(0);
}
assert.deepEqual(readdirSync('.'), []);
const stdin = readFileSync(0, 'utf8');
const model = ${JSON.stringify(model)};
const answer = ${JSON.stringify(selectQuestions(1, ['nested'])[0]?.groundTruth)};
const usage = { output_tokens: 5 };
if (agy) {
  assert.equal(stdin, '');
  assert(args.pop().startsWith('--print=Do NOT use any tools'));
  assert.deepEqual(args, ['--model', model, '--output-format', 'stream-json', '--disable-slash-commands', '--effort', 'low']);
  console.log(JSON.stringify({ event: 'init', init: { model } }));
  console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: answer, num_turns: 1, usage } }));
} else {
  const sysIndex = args.indexOf('--system-prompt');
  assert(sysIndex !== -1 && args[sysIndex + 1].startsWith('Do NOT use any tools'));
  args.splice(sysIndex, 2);
  assert(stdin.length > 0);
  assert.deepEqual(args, ['-p', '--model', model, '--tools', '', '--disable-slash-commands', '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config', '--output-format', 'json', '--effort', 'low']);
  console.log(JSON.stringify({ type: 'result', is_error: false, result: answer, num_turns: 1, usage }));
}
`, { mode: 0o700 });
    const args = [`--${mode}`, '--config', fileURLToPath(new URL(`../models.${config}.json`, import.meta.url)),
      '--run-id', 'test', '--datasets', 'nested', '--limit', '1', '--formats', 'terset', '--max-calls', '1', '--max-input-tokens', '100000',
      '--max-output-tokens', '128', '--per-call-max-output-tokens', '128', '--time-limit-seconds', '60'];
    await main(args, () => {}, dir);
    await main(args, () => {}, dir);
    expect(await readSavedRun(dir, 'test')).toMatchObject({
      mode, status: 'complete', collection: { transport: `${mode}-cli-subscription` },
      budgetUsed: { calls: 1 }, rows: [{ model, correct: true, toolInvocations: 0, outputTokens: 5 }],
    });
    expect(await readFile(join(dir, 'test.md'), 'utf8')).toContain(label);
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});

it('records explicit medium Claude reasoning effort and refuses mismatched effort on resume or dry-run', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'terset-claude-effort-test-'));
  try {
    vi.stubEnv('PATH', dir);
    const answer = selectQuestions(1, ['nested'])[0]?.groundTruth;
    await writeFile(join(dir, 'claude'), `#!${process.execPath}
const assert = require('node:assert/strict');
const args = process.argv.slice(2);
if (args[0] === '--version') {
  console.log('2.1.352 (Claude Code)');
  process.exit(0);
}
assert.equal(args[args.indexOf('--effort') + 1], 'medium');
console.log(JSON.stringify({ type: 'result', is_error: false, result: ${JSON.stringify(answer)}, num_turns: 1, usage: { output_tokens: 9 } }));
`, { mode: 0o700 });
    const base = ['--claude', '--config', fileURLToPath(new URL('../models.claude-opus.json', import.meta.url)),
      '--run-id', 'effort-test', '--datasets', 'nested', '--limit', '1', '--formats', 'terset', '--max-calls', '1',
      '--max-input-tokens', '100000', '--max-output-tokens', '128', '--per-call-max-output-tokens', '128'];
    await main([...base, '--reasoning-effort', 'medium'], () => {}, dir);
    expect(await readSavedRun(dir, 'effort-test')).toMatchObject({
      mode: 'claude', status: 'complete', collection: { reasoningEffort: 'medium' },
    });
    await expect(main([...base, '--dry-run', '--reasoning-effort', 'low'], () => {}, dir)).rejects.toThrow(/Reasoning effort differs/u);
    await expect(main([...base, '--reasoning-effort', 'low'], () => {}, dir)).rejects.toThrow(/Reasoning effort differs/u);
    await expect(main([...base, '--dry-run', '--reasoning-effort', 'typo'], () => {}, dir)).rejects.toThrow();
    await expect(main([...base, '--dry-run', '--reasoning-effort', 'typo', '--reasoning-effort', 'medium'], () => {}, dir)).rejects.toThrow(/at most once/u);
    await expect(main(['--agy', '--dry-run', '--reasoning-effort', 'medium', '--config', fileURLToPath(new URL('../models.agy-helium.json', import.meta.url)),
      '--datasets', 'nested', '--limit', '1', '--formats', 'terset', '--max-calls', '1', '--max-input-tokens', '100000',
      '--max-output-tokens', '128', '--per-call-max-output-tokens', '128'], () => {}, dir)).rejects.toThrow(/only in claude mode/u);
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});
