import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { hash } from '../data.ts';
import { ANSWER_PROMPTS, END_LINE, ROUND_TWO_SEEDS, SEEDS, SHARED_PROMPT, makeOutputPrompt, outputDataUrl, serializeTasks } from './freeze.ts';
import { ARMS, MODEL_IDS, OUTPUT_CAP, PASS_RULE, ROUND_ONE_ARMS, TASK_COUNT, TOON_DECODE_OPTIONS, WIN_RULE, outputTaskSchema } from './schema.ts';
import type { Round } from './schema.ts';

const tasksUrl = new URL('../../data/output/tasks.json', import.meta.url);
const rounds: Round[] = ['1', '2'];

it.each(rounds)('matches the round %s frozen task and generator hashes', async round => {
  const data = outputDataUrl(round);
  const sourceName = round === '1' ? 'freeze-round-one.ts.txt' : 'freeze.ts';
  const [readme, tasks, source] = await Promise.all([
    readFile(new URL('README.md', data), 'utf8'),
    readFile(new URL('tasks.json', data)),
    readFile(new URL(sourceName, import.meta.url)),
  ]);
  expect(readme).toContain(`| \`tasks.json\` | ${tasks.length} | ${hash(tasks)} |`);
  expect(readme).toContain(`| \`bench/src/output/freeze.ts\` | ${source.length} | ${hash(source)} |`);
  expect(tasks.toString()).toBe(serializeTasks(round));
});

it.each(rounds)('records the round %s prompts, seeds, models, cap and rule', async round => {
  const readme = await readFile(new URL('README.md', outputDataUrl(round)), 'utf8');
  const [arms, seeds, rule] = round === '1' ? [ROUND_ONE_ARMS, SEEDS, PASS_RULE] : [ARMS, ROUND_TWO_SEEDS, WIN_RULE];
  for (const prompt of [SHARED_PROMPT, ...arms.map(arm => ANSWER_PROMPTS[arm])]) {
    expect(readme).toContain(`\`\`\`text\n${prompt}\n\`\`\``);
  }
  for (const value of [END_LINE, ...seeds, ...MODEL_IDS, OUTPUT_CAP]) expect(readme).toContain(`\`${value}\``);
  expect(readme).toContain(rule);
  if (round === '2') expect(readme).toContain('`strict: ' + String(TOON_DECODE_OPTIONS.strict) + '`');
});

it('names the same fields and types in every arm', () => {
  const task = outputTaskSchema.parse({
    id: 'example', input: 'One item.', records: [{ id: 'abc' }],
    columns: [{ path: 'id', type: 'string' }, { path: 'active', type: 'boolean' },
      { path: 'address.city', type: 'string' }, { path: 'address.zone', type: 'number' }],
  });
  const fields = 'id (text), active (true or false), address.city (text), address.zone (number)';
  for (const arm of ARMS) {
    const { system } = makeOutputPrompt(task, arm);
    expect(system).toContain(fields);
    expect(system).not.toContain('{{');
  }
});

it('includes a line break and a tab among the awkward notes', async () => {
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(await readFile(tasksUrl, 'utf8')) as unknown);
  const notes = new Set(tasks.filter(task => task.id.startsWith('awkward-100-'))
    .flatMap(task => task.records.map(record => record.note)));
  expect(notes.has('two\nlines')).toBe(true);
  expect(notes.has('left\tright')).toBe(true);
});

it.each(rounds)('covers every round %s shape, size and seed with the same user message across arms', async round => {
  const taskFile = new URL('tasks.json', outputDataUrl(round));
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(await readFile(taskFile, 'utf8')) as unknown);
  const seeds = round === '1' ? SEEDS : ROUND_TWO_SEEDS;
  expect(tasks).toHaveLength(TASK_COUNT);
  const ids = ['even', 'missing', 'awkward', 'nested'].flatMap(shape => [5, 25, 100]
    .flatMap(size => seeds.map(seed => `${shape}-${size}-${seed}`)));
  expect(tasks.map(task => task.id)).toEqual(ids);
  for (const task of tasks) {
    expect(task.records).toHaveLength(Number(task.id.split('-')[1]));
    for (const arm of ARMS) expect(makeOutputPrompt(task, arm).user).toBe(task.input);
  }
});
