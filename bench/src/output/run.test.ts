import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encode } from '@stackdeck/terset';
import { encode as encodeToon } from '@toon-format/toon';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import sampleConfig from '../../models.sample.json' with { type: 'json' };
import * as clients from '../clients.ts';
import { main, markdown, outputResultSchema } from './run.ts';
import { ARMS, MODEL_IDS, OUTPUT_CAP, outputTaskSchema, WIN_RULE } from './schema.ts';

const directories: string[] = [];
async function scratch(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'terset-output-'));
  directories.push(dir);
  return dir;
}

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(directories.splice(0).map(dir => rm(dir, { recursive: true })));
});

const SILENT = () => undefined;
const HTTP_BUDGET = ['--max-input-tokens', '1000000', '--max-output-tokens', '100000',
  '--per-call-max-output-tokens', String(OUTPUT_CAP)];

it('blocks a live runner and resumes its saved reservation after SIGTERM', async () => {
  const directory = await scratch();
  const config = join(directory, 'models.json');
  await writeFile(config, JSON.stringify({ models: [sampleConfig.models[0]] }));
  const args = ['--http', '--config', config, '--run-id', 'interrupted', '--max-calls', '4', ...HTTP_BUDGET];
  const child = spawn(process.execPath, ['--input-type=module', '--eval', `
    import { main } from ${JSON.stringify(new URL('./run.ts', import.meta.url).href)};
    const [directory, ...args] = process.argv.slice(1);
    process.on('disconnect', () => process.exit(1));
    await main(args, () => {}, directory, {
      baseUrl: 'https://example.invalid',
      apiKey: 'fixture-token',
      fetch: () => {
        process.send('reserved');
        return new Promise(() => {});
      },
    });
  `, '--', directory, ...args], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  const exited = once(child, 'exit');
  const fetcher = vi.fn<typeof fetch>();
  const transport = { fetch: fetcher, baseUrl: 'https://example.invalid', apiKey: 'fixture-token' };
  try {
    await Promise.race([
      once(child, 'message'),
      exited.then(result => { throw new Error(`Fixture runner exited before reserving a call: ${JSON.stringify(result)}`); }),
    ]);
    await expect(main(args, SILENT, directory, transport)).rejects.toThrow('Run id is locked by a live process');
    child.kill('SIGTERM');
    expect(await exited).toEqual([null, 'SIGTERM']);

    const resumed = await main(args, SILENT, directory, transport);
    expect(resumed?.reason).toBe('max calls');
    expect(resumed?.attempts).toMatchObject([{ arm: 'json', status: 'reserved', outputTokens: OUTPUT_CAP }]);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await readdir(directory)).sort()).toEqual(['interrupted.json', 'interrupted.md', 'models.json']);
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await exited;
  }
});

it('prints a dry run without constructing clients or writing results', async () => {
  const directory = await scratch();
  const config = join(directory, 'models.json');
  await writeFile(config, JSON.stringify({ models: sampleConfig.models.map((model, index) => ({ ...model, id: MODEL_IDS[index] })) }));
  const http = vi.spyOn(clients, 'httpClient');
  const fake = vi.spyOn(clients, 'fakeClient');
  const log = vi.fn<(text: string) => void>();
  await main(['--dry-run', '--http', '--config', config, '--max-calls', '480', ...HTTP_BUDGET], log, directory);
  expect(http).not.toHaveBeenCalled();
  expect(fake).not.toHaveBeenCalled();
  expect(await readdir(directory)).toEqual(['models.json']);
  const plan = log.mock.calls.flat().join('\n');
  expect(plan).toMatch(/\| claude-opus-5-5 \| 240 \| \d+ \| \d+ \| 1966080 \| \$\d+\.\d+ \|/);
  expect(plan).toMatch(/\| gpt-6\.2-sol \| 240 \| \d+ \| \d+ \| 1966080 \| \$\d+\.\d+ \|/);
  expect(plan).toMatch(/\| Total \| 480 \| \d+ \| \d+ \| 3932160 \| \$\d+\.\d+ \|/);
});

it('requires config and all four budget flags before HTTP mode', async () => {
  const http = vi.spyOn(clients, 'httpClient');
  const options = ['--config', 'models.json', '--max-calls', '360', ...HTTP_BUDGET];
  for (let index = 0; index < options.length; index += 2) {
    const incomplete = [...options.slice(0, index), ...options.slice(index + 2)];
    await expect(main(['--http', ...incomplete], SILENT)).rejects.toThrow('HTTP mode requires --config and all four explicit budget flags');
  }
  expect(http).not.toHaveBeenCalled();
});

it('scores 60 of 60 in each fake arm and reports the same totals as a recount of the JSON', async () => {
  const directory = await scratch();
  await main(['--fake', '--run-id', 'fake'], SILENT, directory);
  const result = outputResultSchema.parse(JSON.parse(await readFile(join(directory, 'fake.json'), 'utf8')) as unknown);
  const report = await readFile(join(directory, 'fake.md'), 'utf8');
  expect(result.status).toBe('complete');
  expect(result.round).toBe('2');
  expect(result.rows).toHaveLength(480);
  expect(result.rows.every(row => /-2026120[1-5]$/.test(row.taskId))).toBe(true);
  expect(report).toContain(WIN_RULE);
  for (const model of MODEL_IDS) {
    const section = report.split(`## ${model}\n`)[1]?.split('\n## ')[0];
    expect(section).toBeDefined();
    const rows = result.rows.filter(row => row.model === model);
    const recount = ARMS.map(arm => {
      const answers = rows.filter(row => row.arm === arm);
      const parsed = answers.filter(answer => answer.parsed).length;
      const exact = answers.filter(answer => answer.exact).length;
      const right = answers.reduce((sum, answer) => sum + answer.recordsRight, 0);
      const total = answers.reduce((sum, answer) => sum + answer.recordCount, 0);
      const tokens = answers.reduce((sum, answer) => sum + answer.outputTokens, 0);
      const cutOff = answers.filter(answer => answer.cutOff).length;
      expect([parsed, exact, answers.length, right, total, cutOff]).toEqual([60, 60, 60, 2600, 2600, 0]);
      return `| ${arm} | ${parsed}/60 | ${exact}/60 | ${right}/${total} | ${tokens} | ${cutOff} |`;
    });
    expect(section?.split('\n').filter(line => /^\| (json|toon|terset|rows) /.test(line))).toEqual(recount);
    const tokens = (arm: string) => rows.filter(row => row.arm === arm).reduce((sum, row) => sum + row.outputTokens, 0);
    const win = tokens('terset') < Math.min(tokens('json'), tokens('toon'));
    expect(section).toContain('Win rule: **' + (win ? 'win' : 'no win') + '**');
  }

  const tiedAccuracy = result.rows.map(row => ({ ...row, outputTokens: row.arm === 'terset' ? 10 : 20 }));
  expect(markdown({ ...result, rows: tiedAccuracy }).match(/Win rule: \*\*win\*\*/g)).toHaveLength(2);
  for (const baseline of ['json', 'toon']) {
    const tokenTie = tiedAccuracy.map(row => row.arm === baseline ? { ...row, outputTokens: 10 } : row);
    expect(markdown({ ...result, rows: tokenTie }).match(/Win rule: \*\*no win\*\*/g)).toHaveLength(2);

    const extraMiss = tiedAccuracy.map(row => row.arm === 'terset' || row.arm === baseline
      ? { ...row, exact: row.arm === baseline } : { ...row, exact: false });
    expect(markdown({ ...result, rows: extraMiss }).match(/Win rule: \*\*no win\*\*/g)).toHaveLength(2);
  }
}, 30_000);

it('keeps the original three-arm comparison when round one is selected', async () => {
  const directory = await scratch();
  const result = await main(['--round', '1', '--fake', '--run-id', 'round-one'], SILENT, directory);
  const report = await readFile(join(directory, 'round-one.md'), 'utf8');
  if (!result) throw new Error('Missing round-one result');
  const { round, ...legacyResult } = result;
  expect(round).toBe('1');
  expect(result.rows).toHaveLength(360);
  expect(result.rows.every(row => row.arm !== 'toon' && /-2026113[0-4]$/.test(row.taskId))).toBe(true);
  expect(report.match(/Pass rule: \*\*pass\*\*/g)).toHaveLength(2);
  expect(markdown(outputResultSchema.parse(legacyResult))).toBe(report);
});

it.each(MODEL_IDS)('resumes %s through fake fetch and retains the charge for the failed request', async modelId => {
  const model = sampleConfig.models[modelId === MODEL_IDS[0] ? 0 : 1];
  if (!model) throw new Error('Missing sample model');
  const { api } = model;
  const directory = await scratch();
  const config = join(directory, 'models.json');
  await writeFile(config, JSON.stringify({ models: [{ ...model, id: modelId }] }));
  const options = ['--http', '--config', config, '--run-id', 'resume', ...HTTP_BUDGET];
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(await readFile(new URL('../../data/output-2/tasks.json', import.meta.url), 'utf8')) as unknown);
  const task = tasks[0];
  if (!task) throw new Error('Missing task');

  function reply(text: string, outputTokens: number, cutOff = false): Response {
    return api === 'anthropic'
      ? Response.json({ content: [{ type: 'text', text }], stop_reason: cutOff ? 'max_tokens' : 'end_turn',
        usage: { input_tokens: 17, output_tokens: outputTokens } })
      : Response.json({ choices: [{ message: { content: text }, finish_reason: cutOff ? 'length' : 'stop' }],
        usage: { prompt_tokens: 17, completion_tokens: outputTokens } });
  }
  const fetcher = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(reply(JSON.stringify(task.records), 9))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(reply(encodeToon(task.records), 10))
    .mockResolvedValueOnce(reply(encode(task.records), 11, true))
    .mockResolvedValueOnce(reply('missing end line', 13));
  const transport = { fetch: fetcher, baseUrl: 'https://example.invalid', apiKey: 'fixture-token' };
  const stopped = await main([...options, '--max-calls', '3'], SILENT, directory, transport);
  expect(stopped?.reason).toBe('max calls');
  expect(fetcher).not.toHaveBeenCalled();

  const partial = await main([...options, '--max-calls', '4'], SILENT, directory, transport);
  expect(partial?.rows.map(row => row.arm)).toEqual(['json']);
  expect(partial?.attempts).toMatchObject([{ arm: 'toon', status: 'failed', outputTokens: 8192 }]);
  expect(fetcher).toHaveBeenCalledTimes(2);

  const resumed = await main([...options, '--max-calls', '5'], SILENT, directory, transport);
  expect(fetcher).toHaveBeenCalledTimes(5);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(Array.from({ length: 5 }, () =>
    `https://example.invalid/v1/${api === 'anthropic' ? 'messages' : 'chat/completions'}`));
  expect(resumed?.budgetUsed).toMatchObject({ calls: 5, outputTokens: 8235 });
  expect(resumed?.rows).toMatchObject([
    { arm: 'json', parsed: true, exact: true, cutOff: false, outputTokens: 9 },
    { arm: 'toon', parsed: true, exact: true, cutOff: false, outputTokens: 10 },
    { arm: 'terset', parsed: false, exact: false, cutOff: true, outputTokens: 11 },
    { arm: 'rows', parsed: false, exact: false, cutOff: false, outputTokens: 13, error: 'Missing END_ROWS end line' },
  ]);
  const report = await readFile(join(directory, 'resume.md'), 'utf8');
  expect(report).toContain('| terset | 0/1 | 0/1 | 0/5 | 11 | 1 |');
  expect(report).toContain('Win rule: pending');
});
