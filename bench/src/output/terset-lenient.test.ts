import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { outputTaskSchema } from './schema.ts';
import { readTerset } from './terset-lenient.ts';

const tasks = z.array(outputTaskSchema).parse(JSON.parse(
  readFileSync(new URL('../../data/output/tasks.json', import.meta.url), 'utf8'),
));
const byId = new Map(tasks.map(task => [task.id, task.records]));

// Two complete answers from the recorded run, in model order.
it.each(['"brass, small"', 'brass, small'])('reads the recorded awkward answer with the cell %s', brass => {
  const text = [
    '[5]', 'id\tquantity\tactive\tnote', 'item-30-1\t244\tfalse\t""',
    'item-30-2\t69\tfalse\t', 'item-30-3\t437\ttrue\t' + brass,
    'item-30-4\t345\ttrue\t"mark \\"A\\""', 'item-30-5\t480\ttrue\t"two\\nlines"',
  ].join('\n');
  expect(readTerset(text)).toStrictEqual(byId.get('awkward-5-20261130'));
});

it('reads trailing named cells on a short row', () => {
  const text = '[2]\nid\tquantity\tactive\tnote\na\tquantity=42\tnote=tray 6\nb\t19\ttrue\ttray 2';
  expect(readTerset(text)).toStrictEqual([
    { id: 'a', quantity: 42, note: 'tray 6' }, { id: 'b', quantity: 19, active: true, note: 'tray 2' },
  ]);
});

// Recorded form: the header leaves out a sparse field and rows name it after the header cells.
it('reads named cells after the header cells as new fields', () => {
  const text = '[3]\nid\tquantity\tactive\nitem-30-1\t244\tfalse\tnote=tray 6\nitem-30-2\t35\ttrue\nitem-30-3\t7\ttrue\tnote=tray 9';
  expect(readTerset(text)).toStrictEqual([
    { id: 'item-30-1', quantity: 244, active: false, note: 'tray 6' },
    { id: 'item-30-2', quantity: 35, active: true },
    { id: 'item-30-3', quantity: 7, active: true, note: 'tray 9' },
  ]);
});

// Recorded form: a row stops early and leaves its last cells out.
it('reads a row that leaves out its last cells as absent fields', () => {
  const text = '[2]\nid\tquantity\tactive\tnote\nitem-34-24\t55\tfalse\ttray 29\nitem-34-25\t53\tfalse';
  expect(readTerset(text)).toStrictEqual([
    { id: 'item-34-24', quantity: 55, active: false, note: 'tray 29' },
    { id: 'item-34-25', quantity: 53, active: false },
  ]);
});

it('keeps every decoded field for exact scoring', () => {
  const records = readTerset('[2]\nid\t__proto__\na\t1\nb\t2');
  expect(Object.keys(records[0] ?? {})).toEqual(['id', '__proto__']);
});

it.each([
  ['wrong count', '[3]\nid\tnote\na\t"brass, small"\nb\t""'],
  ['unknown name', '[2]\nid\tactive\tnote\na\tother=tray 6\nb\ttrue\ttray 2'],
  ['extra cell that is not named', '[2]\nid\tquantity\tactive\na\t244\tfalse\ttray 6\nb\t35\ttrue'],
  ['extra cell that names a header column', '[2]\nid\tquantity\tactive\na\t244\tfalse\tactive=true\nb\t35\ttrue'],
  ['repeated name', '[2]\nid\tquantity\tactive\tnote\na\tquantity=42\tquantity=19\nb\t19\ttrue\ttray 2'],
  ['malformed JSON string', '[2]\nid\tnote\na\t"brass, small\nb\t""'],
  ['plain text', 'These are two records.'],
  ['JSON array', '[{"id":"a"}]'],
])('rejects %s', (_description, text) => {
  expect(() => readTerset(text)).toThrow(SyntaxError);
});

const results = new URL('../../results/output-2026-11-30.json', import.meta.url);
const recordedRows = z.object({
  rows: z.array(z.object({ arm: z.string(), model: z.string(), taskId: z.string(), text: z.string(), exact: z.boolean() })),
});

it.skipIf(!existsSync(results))('rechecks all 120 recorded Terset answers against the frozen records', () => {
  const { rows } = recordedRows.parse(JSON.parse(readFileSync(results, 'utf8')));
  const answers = rows.filter(row => row.arm === 'terset');
  const unsupported: string[] = [];
  let kept = 0;
  let recovered = 0;
  for (const row of answers) {
    const expected = byId.get(row.taskId);
    expect(expected).toBeDefined();
    const text = row.text.replace(/^\x60{3}[\w-]*\r?\n|\r?\n\x60{3}$/, '');
    let actual;
    try { actual = readTerset(text); }
    catch (error) {
      if (row.exact || !(error instanceof SyntaxError)) throw error;
      unsupported.push(row.taskId);
      continue;
    }
    expect(actual, row.taskId).toStrictEqual(expected);
    if (row.exact) kept++;
    else recovered++;
  }
  expect(answers).toHaveLength(120);
  expect({ kept, recovered, unsupported }).toEqual({
    kept: 86, recovered: 34, unsupported: [],
  });
});
