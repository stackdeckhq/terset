import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { hash } from '../data.ts';
import { ANSWER_PROMPTS, END_LINE, SEEDS, SHARED_PROMPT, makeOutputPrompt, serializeTasks } from './freeze.ts';
import { ARMS, MODEL_IDS, OUTPUT_CAP, PASS_RULE, ROUND_ONE_ARMS, TASK_COUNT, outputTaskSchema } from './schema.ts';

const tasksUrl = new URL('../../data/output/tasks.json', import.meta.url);
const readmeUrl = new URL('../../data/output/README.md', import.meta.url);

it('matches the frozen task and generator hashes', async () => {
  const [readme, tasks, source] = await Promise.all([
    readFile(readmeUrl, 'utf8'), readFile(tasksUrl), readFile(new URL('./freeze-round-one.ts.txt', import.meta.url)),
  ]);
  expect(readme).toContain(`| \`tasks.json\` | ${tasks.length} | ${hash(tasks)} |`);
  expect(readme).toContain(`| \`bench/src/output/freeze.ts\` | ${source.length} | ${hash(source)} |`);
  expect(tasks.toString()).toBe(serializeTasks());
});

it('records the prompts, seeds, models, cap and pass rule', async () => {
  const readme = await readFile(readmeUrl, 'utf8');
  for (const prompt of [SHARED_PROMPT, ...ROUND_ONE_ARMS.map(arm => ANSWER_PROMPTS[arm])]) {
    expect(readme).toContain(`\`\`\`text\n${prompt}\n\`\`\``);
  }
  for (const value of [END_LINE, ...SEEDS, ...MODEL_IDS, OUTPUT_CAP]) expect(readme).toContain(`\`${value}\``);
  expect(readme).toContain(PASS_RULE);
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

it('covers every shape, size and seed with the same user message across arms', async () => {
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(await readFile(tasksUrl, 'utf8')) as unknown);
  expect(tasks).toHaveLength(TASK_COUNT);
  const ids = ['even', 'missing', 'awkward', 'nested'].flatMap(shape => [5, 25, 100]
    .flatMap(size => SEEDS.map(seed => `${shape}-${size}-${seed}`)));
  expect(tasks.map(task => task.id)).toEqual(ids);
  for (const task of tasks) {
    expect(task.records).toHaveLength(Number(task.id.split('-')[1]));
    for (const arm of ARMS) expect(makeOutputPrompt(task, arm).user).toBe(task.input);
  }
});
