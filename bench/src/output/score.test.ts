import { readRows } from '@stackdeck/terset';
import { expect, it } from 'vitest';
import { scoreAnswer } from './score.ts';
import type { Arm, OutputTask } from './schema.ts';

const task: OutputTask = {
  id: 'example',
  columns: [{ path: 'id', type: 'string' }, { path: 'quantity', type: 'number' }],
  input: 'Two items.',
  records: [{ id: 'abc', quantity: 42 }, { id: 'xyz', quantity: 19 }],
};

it.each([
  ['json', '[{"id":"abc","quantity":42},{"id":"xyz","quantity":19}]'],
  ['terset', '[2]\nid\tquantity\nabc\t42\nxyz\t19'],
  ['rows', 'abc\t42\nxyz\t19\nEND_ROWS'],
] satisfies [Arm, string][])('scores an exact %s answer and keeps the reported token count', async (arm, text) => {
  expect(await scoreAnswer(task, arm, { text, outputTokens: 12 })).toMatchObject({
    parsed: true, exact: true, recordsRight: 2, recordCount: 2, recordShare: 1, outputTokens: 12, cutOff: false,
  });
});

it.each([
  ['json', '```json\n[{"id":"abc","quantity":42},{"id":"xyz","quantity":19}]\n```\n'],
  ['terset', '```\n[2]\nid\tquantity\nabc\t42\nxyz\t19\n```'],
  ['rows', '```\nabc\t42\nxyz\t19\nEND_ROWS\n```'],
] satisfies [Arm, string][])('accepts one code fence around a %s answer, the same in every arm', async (arm, text) => {
  expect(await scoreAnswer(task, arm, { text, outputTokens: 12 })).toMatchObject({ parsed: true, exact: true });
});

it('requires the key order and computes the share by record position', async () => {
  const text = '[{"quantity":42,"id":"abc"},{"id":"xyz","quantity":19}]';
  expect(await scoreAnswer(task, 'json', { text, outputTokens: 12 })).toMatchObject({
    parsed: true, exact: false, recordsRight: 1, recordShare: 0.5,
  });
});

it('compares nested key order and preserves scalar types', async () => {
  const nested = { ...task, records: [{ id: 'abc', address: { city: 'Grid-1', zone: 42 } },
    { id: 'xyz', address: { city: 'Grid-2', zone: 19 } }] };
  const text = '[{"id":"abc","address":{"zone":42,"city":"Grid-1"}},{"id":"xyz","address":{"city":"Grid-2","zone":"19"}}]';
  expect(await scoreAnswer(nested, 'json', { text, outputTokens: 12 })).toMatchObject({
    parsed: true, exact: false, recordsRight: 0, recordShare: 0,
  });
});

it('counts a provider cut-off as a failed answer even if its text is valid', async () => {
  const text = '[{"id":"abc","quantity":42},{"id":"xyz","quantity":19}]';
  expect(await scoreAnswer(task, 'json', { text, outputTokens: 8192 }, true)).toMatchObject({
    parsed: false, exact: false, recordsRight: 0, recordShare: 0, outputTokens: 8192, cutOff: true,
  });
});

it('does not discard an unexpected key when validating JSON records', async () => {
  const text = '[{"id":"abc","quantity":42,"__proto__":null},{"id":"xyz","quantity":19}]';
  expect(await scoreAnswer(task, 'json', { text, outputTokens: 12 })).toMatchObject({
    parsed: true, exact: false, recordsRight: 1,
  });
});

it.each(['2', '3'] as const)('reads a fenced TOON answer with a mismatched array count in round %s', async round => {
  const text = '\x60\x60\x60toon\n[3]{id,quantity}:\n  abc,42\n  xyz,19\n\x60\x60\x60';
  expect(await scoreAnswer(task, 'toon', { text, outputTokens: 12 }, false, round)).toMatchObject({
    parsed: true, exact: true, recordsRight: 2,
  });
});

// Recorded in the round-two smoke: the TOON rule text shows a named array, and a model copied that form.
it.each(['2', '3'] as const)('reads a TOON answer that puts the records under one name in round %s', async round => {
  const text = 'items[2]{id,quantity}:\n  abc,42\n  xyz,19';
  expect(await scoreAnswer(task, 'toon', { text, outputTokens: 12 }, false, round)).toMatchObject({
    parsed: true, exact: true, recordsRight: 2,
  });
  const two = 'items[2]{id,quantity}:\n  abc,42\n  xyz,19\nother: 1';
  expect(await scoreAnswer(task, 'toon', { text: two, outputTokens: 12 }, false, round)).toMatchObject({ parsed: false });
});

it('scores a Terset answer with an extra JSON string spelling', async () => {
  const text = '[2]\nid\tquantity\tlabel\nabc\t42\t"brass, small"\nxyz\t19\tlarge';
  const labeled = { ...task, records: [{ id: 'abc', quantity: 42, label: 'brass, small' },
    { id: 'xyz', quantity: 19, label: 'large' }] };
  expect(await scoreAnswer(labeled, 'terset', { text, outputTokens: 12 })).toMatchObject({ parsed: true, exact: true });
  expect(await scoreAnswer(labeled, 'terset', { text, outputTokens: 12 }, false, '1')).toMatchObject({
    parsed: false, exact: false,
  });
});

it('scores the unmodified profile answer under the shipped reader rules', async () => {
  const text = 'abc\t42\nxyz\t19\nEND_ROWS';
  expect(readRows(text, task.columns)).toEqual(task.records);
  expect(await scoreAnswer(task, 'profile', { text, outputTokens: 12 }, false, '3')).toMatchObject({
    parsed: true, exact: true,
  });
  const padded = text + ' ';
  expect(() => readRows(padded, task.columns)).toThrow('Missing END_ROWS end line.');
  expect(await scoreAnswer(task, 'profile', { text: padded, outputTokens: 12 }, false, '3')).toMatchObject({
    parsed: false, exact: false, error: 'Missing END_ROWS end line.',
  });
  expect(await scoreAnswer(task, 'rows', { text: padded, outputTokens: 12 }, false, '2')).toMatchObject({
    parsed: true, exact: true,
  });
});
