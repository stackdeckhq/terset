import { readFile } from 'node:fs/promises';
import { writePrompt } from '@stackdeck/terset';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { hash } from '../data.ts';
import { ANSWER_PROMPTS, END_LINE, ROUND_TWO_SEEDS, SEEDS, SHARED_PROMPT, makeOutputPrompt, outputDataUrl, serializeTasks } from './freeze.ts';
import { ARMS, MODEL_IDS, OUTPUT_CAP, PASS_RULE, PROFILE_WIN_RULE, ROUND_ONE_ARMS, TASK_COUNT, TOON_DECODE_OPTIONS, WIN_RULE, outputTaskSchema } from './schema.ts';
import type { Round } from './schema.ts';

const tasksUrl = new URL('../../data/output/tasks.json', import.meta.url);
const rounds: Round[] = ['1', '2'];

it.each(rounds)('matches the round %s frozen task and generator hashes', async round => {
  const data = outputDataUrl(round);
  const sourceName = round === '1' ? 'freeze-round-one.ts.txt' : 'freeze-round-two.ts.txt';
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

it('pins the round-three hashes and records its exact prompts and rule', async () => {
  const data = outputDataUrl('3');
  const [tasks, source] = await Promise.all([
    readFile(new URL('tasks.json', data)),
    readFile(new URL('freeze.ts', import.meta.url)),
  ]);
  expect(hash(tasks)).toBe('40992429a10a554caa6786c2a0b9649320a70cfe8764c2e1d85513d09eec030d');
  expect(hash(source)).toBe('c0afaffe65ab53495588244e5c52b692fed9dd5e8751d83e453ed3a7f62eae0a');
  expect(tasks.toString()).toBe(serializeTasks('3'));

  const readme = await readFile(new URL('README.md', data), 'utf8');
  expect(readme).toContain(`| \`tasks.json\` | ${tasks.length} | ${hash(tasks)} |`);
  expect(readme).toContain(`| \`bench/src/output/freeze.ts\` | ${source.length} | ${hash(source)} |`);
  const frozenTasks = z.array(outputTaskSchema).parse(JSON.parse(tasks.toString()) as unknown);
  const profilePrompts = new Set(frozenTasks.map(task => makeOutputPrompt(task, 'profile').system));
  for (const prompt of [SHARED_PROMPT, ANSWER_PROMPTS.json, ANSWER_PROMPTS.toon, ...profilePrompts]) {
    expect(readme).toContain(`\`\`\`text\n${prompt}\n\`\`\``);
  }
  for (const value of [END_LINE, 20261206, 20261207, 20261208, 20261209, ...MODEL_IDS, OUTPUT_CAP]) {
    expect(readme).toContain(`\`${value}\``);
  }
  expect(readme).toContain(PROFILE_WIN_RULE);
  expect(readme).toContain(`\`strict: ${String(TOON_DECODE_OPTIONS.strict)}\``);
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

it('uses the shipped write prompt as the entire profile system message', () => {
  const task = outputTaskSchema.parse({
    id: 'example', input: 'One item.', records: [{ id: 'abc' }],
    columns: [{ path: 'id', type: 'string' }, { path: 'active', type: 'boolean' }],
  });
  expect(makeOutputPrompt(task, 'profile')).toEqual({ system: writePrompt(task.columns), user: task.input });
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

it('balances 60 round-three tasks across shapes and sizes with at least three seeds per cell', () => {
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(serializeTasks('3')) as unknown);
  const shapes = ['even', 'missing', 'awkward', 'nested', 'optional', 'lookalike'];
  const sizes = [5, 25, 100];
  expect(tasks).toHaveLength(60);
  expect(new Set(tasks.map(task => task.id)).size).toBe(60);
  for (const [shapeIndex, shape] of shapes.entries()) {
    const group = tasks.filter(task => task.id.startsWith(shape + '-'));
    expect(group).toHaveLength(10);
    for (const [sizeIndex, size] of sizes.entries()) {
      const cell = group.filter(task => task.id.startsWith(`${shape}-${size}-`));
      const seeds = sizeIndex === shapeIndex % sizes.length
        ? [20261206, 20261207, 20261208, 20261209] : [20261206, 20261207, 20261208];
      expect(cell.map(task => task.id)).toEqual(seeds.map(seed => `${shape}-${size}-${seed}`));
      for (const task of cell) {
        expect(task.records).toHaveLength(size);
        for (const arm of ['json', 'toon', 'profile'] as const) {
          expect(makeOutputPrompt(task, arm).user).toBe(task.input);
        }
      }
    }
  }
});

it('states each independently optional value or absence and keeps trailing optional fields', () => {
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(serializeTasks('3')) as unknown);
  const optional = tasks.filter(task => task.id.startsWith('optional-'));
  expect(optional).toHaveLength(10);
  for (const task of optional) {
    const sentences = task.input.split('\n');
    const fields = { note: 'string', quantity: 'number', active: 'boolean' } as const;
    const masks = task.records.map(record => Object.keys(fields).map(field => Number(Object.hasOwn(record, field))).join(''));
    expect(masks).toEqual(expect.arrayContaining(['000', '100', '010', '001', '111']));
    if (task.records.length > 5) expect(new Set(masks).size).toBe(8);
    for (const [field, type] of Object.entries(fields)) {
      expect(task.columns).toContainEqual({ path: field, type });
      const present = task.records.filter(record => Object.hasOwn(record, field));
      expect(present.length / task.records.length).toBeGreaterThanOrEqual(0.3);
      expect(present.length / task.records.length).toBeLessThanOrEqual(0.6);
      for (const [index, record] of task.records.entries()) {
        const value = record[field];
        const wording = value === undefined ? `Its ${field} is absent.`
          : type === 'string' ? `Its ${field} is the JSON string ${JSON.stringify(value)}.`
            : `Its ${field} is ${JSON.stringify(value)}.`;
        expect(sentences[index]).toContain(wording);
        if (value !== undefined) expect(typeof value).toBe(type);
      }
    }
  }
});

it('preserves every lookalike as explicitly stated text even in the smallest tasks', () => {
  const tasks = z.array(outputTaskSchema).parse(JSON.parse(serializeTasks('3')) as unknown);
  const lookalikes = tasks.filter(task => task.id.startsWith('lookalike-'));
  expect(lookalikes).toHaveLength(10);
  for (const task of lookalikes) {
    const values = task.records.flatMap(({ label, note, code }) => [label, note, code]);
    expect(values).toEqual(expect.arrayContaining([
      '42', '007', '1e3', '-0', 'true', 'false', 'null', '', ' leading', 'trailing ', 'mark "A"', '"start', 'END_ROWS',
    ]));
    const sentences = task.input.split('\n');
    for (const [index, record] of task.records.entries()) {
      for (const field of ['label', 'note', 'code']) {
        expect(typeof record[field]).toBe('string');
        const wording = record[field] === '' ? `Its ${field} is an empty string.`
          : `Its ${field} is the JSON string ${JSON.stringify(record[field])}.`;
        expect(sentences[index]).toContain(wording);
      }
    }
  }
});
