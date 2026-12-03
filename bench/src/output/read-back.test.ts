import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decode } from '@stackdeck/terset';
import { decode as decodeToon } from '@toon-format/toon';
import { afterEach, expect, it } from 'vitest';
import { z } from 'zod';
import sampleConfig from '../../models.sample.json' with { type: 'json' };
import { hash } from '../data.ts';
import { PRIMERS } from '../formats.ts';
import {
  emptyCellCounts, makeReadPrompt, OMIT_LINE, READ_DATA_URL, READ_PROMPT, READ_RULE, READ_SEEDS, READ_SHAPES,
  READ_TERSET_FORMAT, scoreReadAnswer, serializeReadTasks,
} from './read-back.ts';
import { main } from './run.ts';
import { OUTPUT_CAP, READ_ARMS, READ_MODEL_IDS, readTaskSchema, TASK_COUNT } from './schema.ts';
import type { ReadTask } from './schema.ts';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map(dir => rm(dir, { recursive: true })));
});
async function scratch(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'terset-read-back-'));
  directories.push(dir);
  return dir;
}

const tasks = z.array(readTaskSchema).parse(JSON.parse(serializeReadTasks()) as unknown);
function taskById(id: string): ReadTask {
  const task = tasks.find(item => item.id === id);
  if (!task) throw new Error(`No task ${id}`);
  return task;
}
function states(task: ReadTask, field: string): string[] {
  return task.records.map(record => !Object.hasOwn(record, field) ? 'absent'
    : record[field] === '' ? 'empty' : record[field] === null ? 'null' : 'value');
}

it('pins the round-four tasks and records the prompts, seeds, model, cap and rule', async () => {
  const [file, readme] = await Promise.all([
    readFile(new URL('tasks.json', READ_DATA_URL)),
    readFile(new URL('README.md', READ_DATA_URL), 'utf8'),
  ]);
  expect(hash(file)).toBe('b9e0cae8ad394115864a7efd79bd4af4a2356e6eb1b9a8ef7ae1598db308de03');
  expect(file.toString()).toBe(serializeReadTasks());
  expect(readme).toContain(`| \`tasks.json\` | ${file.length} | ${hash(file)} |`);
  for (const prompt of [READ_PROMPT, `${READ_PROMPT} ${OMIT_LINE}`, PRIMERS['json-compact'], PRIMERS.toon]) {
    expect(readme).toContain(`\`\`\`text\n${prompt}\n\`\`\``);
  }
  for (const value of [...READ_SEEDS, ...READ_MODEL_IDS, ...READ_ARMS, OUTPUT_CAP, READ_TERSET_FORMAT]) {
    expect(readme).toContain(`\`${value}\``);
  }
  expect(readme).toContain(READ_RULE);
});

it('balances 60 tasks across six shapes and three sizes', () => {
  expect(tasks).toHaveLength(TASK_COUNT);
  expect(new Set(tasks.map(task => task.id)).size).toBe(TASK_COUNT);
  for (const shape of READ_SHAPES) expect(tasks.filter(task => task.id.startsWith(`${shape}-`))).toHaveLength(10);
  for (const size of [5, 25, 100]) {
    const group = tasks.filter(task => task.id.split('-')[1] === String(size));
    expect(group).toHaveLength(20);
    for (const task of group) expect(task.records).toHaveLength(size);
  }
});

it('puts the states under test in even the five-record tasks', () => {
  for (const seed of READ_SEEDS.slice(0, 3)) {
    // The README "See it" shape: a row with no role next to rows that have one.
    const sparse = states(taskById(`sparse-5-${seed}`), 'role');
    expect(sparse).toContain('absent');
    expect(sparse).toContain('value');
    const mixed = taskById(`mixed-5-${seed}`);
    expect(new Set([...states(mixed, 'name'), ...states(mixed, 'city')])).toEqual(new Set(['absent', 'empty', 'null', 'value']));
    const adjacent = taskById(`adjacent-5-${seed}`);
    const pairs = states(adjacent, 'first').map((first, index) => `${first} ${states(adjacent, 'second')[index] ?? ''}`);
    expect(pairs).toEqual(['absent empty', 'empty absent', 'null absent', 'absent null', 'absent absent']);
    expect(states(taskById(`empty-5-${seed}`), 'city')).toContain('empty');
    expect(states(taskById(`null-5-${seed}`), 'score')).toContain('null');
    expect(states(taskById(`absent-5-${seed}`), 'city')).toContain('absent');
  }
});

it('gives every arm the same instruction and a lossless copy of the records', () => {
  for (const task of tasks) {
    const prompts = Object.fromEntries(READ_ARMS.map(arm => [arm, makeReadPrompt(task, arm)]));
    for (const arm of ['read-json', 'read-toon', 'read-terset'] as const) expect(prompts[arm]?.system).toBe(READ_PROMPT);
    expect(prompts['read-terset-omit']).toEqual({ system: `${READ_PROMPT} ${OMIT_LINE}`, user: prompts['read-terset']?.user });

    const data = (arm: string, primer: string): string => {
      const user = prompts[arm]?.user ?? '';
      expect(user.startsWith(`${primer}\n`)).toBe(true);
      return user.slice(primer.length + 1);
    };
    expect(JSON.parse(data('read-json', PRIMERS['json-compact']))).toEqual(task.records);
    expect(decodeToon(data('read-toon', PRIMERS.toon))).toEqual(task.records);

    // The Terset arm gets the rules fitted to its text on the first line, then one table.
    const [rules = '', ...rest] = (prompts['read-terset']?.user ?? '').split('\n');
    const text = rest.join('\n');
    expect(rules).toContain('Tables use tab-separated headers and rows.');
    expect(text.startsWith(`[${task.records.length}]\n`)).toBe(true);
    expect(decode(text)).toEqual(task.records);
    const hasAbsent = task.columns.some(column => states(task, column.path).includes('absent'));
    expect(rules.includes('Empty cells mean absent.')).toBe(hasAbsent);
  }
});

const HAND_TASK: ReadTask = {
  id: 'hand',
  columns: [{ path: 'id', type: 'string' }, { path: 'name', type: 'string' }, { path: 'role', type: 'string' },
    { path: 'note', type: 'string' }],
  records: [
    { id: 'u1', name: 'Ada', role: 'admin', note: '' },
    { id: 'u2', name: 'Dara', note: null },
  ],
};
const answer = (text: string) => ({ text, outputTokens: 10 });

it('scores a correct hand-made answer as right, whatever the key order or fence', () => {
  const expected = emptyCellCounts();
  expected.from.value.value = 5;
  expected.from.empty.empty = 1;
  expected.from.absent.absent = 1;
  expected.from.null.null = 1;
  const right = { parsed: true, exact: true, recordsRight: 2, recordCount: 2, recordShare: 1, cells: expected, error: null };
  expect(scoreReadAnswer(HAND_TASK, answer(JSON.stringify(HAND_TASK.records)))).toMatchObject(right);
  const reordered = '```json\n[{"note":"","role":"admin","name":"Ada","id":"u1"},{"note":null,"id":"u2","name":"Dara"}]\n```';
  expect(scoreReadAnswer(HAND_TASK, answer(reordered))).toMatchObject(right);
});

it('counts a missing key written as an empty string', () => {
  const text = '[{"id":"u1","name":"Ada","role":"admin","note":""},{"id":"u2","name":"Dara","role":"","note":null}]';
  const score = scoreReadAnswer(HAND_TASK, answer(text));
  expect(score).toMatchObject({ parsed: true, exact: false, recordsRight: 1, recordShare: 0.5 });
  expect(score.cells.from.absent).toEqual({ absent: 0, empty: 1, null: 0, value: 0 });
  expect(score.cells.from.empty.empty).toBe(1);
  expect(score.cells.from.null.null).toBe(1);
});

it('counts a missing key written as null', () => {
  const text = '[{"id":"u1","name":"Ada","role":"admin","note":""},{"id":"u2","name":"Dara","role":null,"note":null}]';
  const score = scoreReadAnswer(HAND_TASK, answer(text));
  expect(score).toMatchObject({ parsed: true, exact: false, recordsRight: 1 });
  expect(score.cells.from.absent).toEqual({ absent: 0, empty: 0, null: 1, value: 0 });
});

it('counts each other way to lose a state, a changed value and an extra key', () => {
  const text = '[{"id":"u1","name":"ada","role":"admin","extra":1},{"id":"u2","name":"Dara","note":""}]';
  const score = scoreReadAnswer(HAND_TASK, answer(text));
  expect(score).toMatchObject({ parsed: true, exact: false, recordsRight: 0 });
  expect(score.cells.from.empty).toEqual({ absent: 1, empty: 0, null: 0, value: 0 });
  expect(score.cells.from.null).toEqual({ absent: 0, empty: 1, null: 0, value: 0 });
  expect(score.cells.from.absent.absent).toBe(1);
  expect([score.cells.valueChanged, score.cells.extraKeys]).toEqual([1, 1]);
});

it('fails a cut-off, unreadable or short answer without inventing cell counts', () => {
  const none = emptyCellCounts();
  expect(scoreReadAnswer(HAND_TASK, answer(JSON.stringify(HAND_TASK.records)), true))
    .toMatchObject({ parsed: false, exact: false, recordsRight: 0, cells: none, error: 'Output limit reached' });
  expect(scoreReadAnswer(HAND_TASK, answer('Here are the records.'))).toMatchObject({ parsed: false, cells: none });
  expect(scoreReadAnswer(HAND_TASK, answer('{"records":[]}')))
    .toMatchObject({ parsed: false, cells: none, error: 'Expected an array of records' });
  const short = scoreReadAnswer(HAND_TASK, answer(JSON.stringify(HAND_TASK.records.slice(0, 1))));
  expect(short).toMatchObject({ parsed: true, exact: false, recordsRight: 1, recordShare: 0.5 });
  expect(short.cells.from.value.value).toBe(3);
});

it('runs round four in fake mode with every record right and a table per cell kind', async () => {
  const directory = await scratch();
  const result = await main(['--round', '4', '--fake', '--run-id', 'read-fake'], () => undefined, directory);
  expect(result).toMatchObject({ round: '4', status: 'complete', plannedCalls: TASK_COUNT * READ_ARMS.length });
  expect(result?.models.map(model => model.id)).toEqual([...READ_MODEL_IDS]);
  expect(result?.rows.every(row => row.exact && row.cells !== undefined)).toBe(true);
  const report = await readFile(join(directory, 'read-fake.md'), 'utf8');
  expect(report).toContain('# Model read-back test (fake)');
  expect(report).toContain(READ_RULE);
  for (const arm of READ_ARMS) expect(report).toContain(`| ${arm} | 60/60 | 60/60 | 2600/2600 |`);
  for (const title of ['### Missing keys', '### Empty text (`""`)', '### Null', '### Values']) expect(report).toContain(title);
  expect(report).toContain('| Arm | Cells checked | Kept | Became "" | Became null | Became a value |');
});

it('refuses any model but the approved one in round four', async () => {
  const directory = await scratch();
  const config = join(directory, 'models.json');
  await writeFile(config, JSON.stringify({ models: [sampleConfig.models[0]] }));
  await expect(main(['--round', '4', '--fake', '--config', config], () => undefined, directory))
    .rejects.toThrow('Model is not allowed for this round');
});
