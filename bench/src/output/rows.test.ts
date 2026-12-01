import { expect, it } from 'vitest';
import { readRows } from './rows.ts';
import type { Column } from './schema.ts';

const columns: Column[] = [
  { path: 'id', type: 'string' }, { path: 'quantity', type: 'number' }, { path: 'active', type: 'boolean' },
];

it('reads a clean answer using the column types', () => {
  expect(readRows('abc\t42\ttrue\nEND_ROWS', columns)).toEqual([{ id: 'abc', quantity: 42, active: true }]);
});

it('rejects a missing end line', () => {
  expect(() => readRows('abc\t42\ttrue', columns)).toThrow('Missing END_ROWS end line');
});

it('rejects a row with too few cells', () => {
  expect(() => readRows('abc\t42\nEND_ROWS', columns)).toThrow('Row 1 has 2 cells; expected 3');
});

it('rejects a row with too many cells', () => {
  expect(() => readRows('abc\t42\ttrue\textra\nEND_ROWS', columns)).toThrow('Row 1 has 4 cells; expected 3');
});

it('accepts a code fence, blank lines and whitespace after the end line', () => {
  const text = '\n```tsv\r\n\r\nabc\t42\ttrue\r\n  \r\nEND_ROWS  \t\r\n```\n';
  expect(readRows(text, columns)).toEqual([{ id: 'abc', quantity: 42, active: true }]);
});

it('omits an empty cell, including in the last column', () => {
  expect(readRows('abc\t42\t\nEND_ROWS', columns)).toEqual([{ id: 'abc', quantity: 42 }]);
});

it('keeps an empty string distinct from an absent cell', () => {
  expect(readRows('""\t42\t\nEND_ROWS', columns)).toEqual([{ id: '', quantity: 42 }]);
});

it('keeps a quoted number as text even in a numeric column', () => {
  expect(readRows('abc\t"42"\ttrue\nEND_ROWS', columns)).toEqual([{ id: 'abc', quantity: '42', active: true }]);
});

it.each([
  ['"brass, small"', 'brass, small'],
  [String.raw`"mark \"A\""`, 'mark "A"'],
])('reads the quoted cell %s as literal text', (cell, value) => {
  expect(readRows(`${cell}\t42\ttrue\nEND_ROWS`, columns)).toEqual([{ id: value, quantity: 42, active: true }]);
});

it('rebuilds nested objects from dotted columns', () => {
  const nested: Column[] = [
    ...columns, { path: 'address.city', type: 'string' }, { path: 'address.zone', type: 'number' },
  ];
  expect(readRows('abc\t42\ttrue\tGrid-1\t2\nEND_ROWS', nested))
    .toEqual([{ id: 'abc', quantity: 42, active: true, address: { city: 'Grid-1', zone: 2 } }]);
});

it.each([
  ['abc\t0x2a\ttrue', 'quantity'],
  ['abc\t42\tyes', 'active'],
  ['"abc\t42\ttrue', 'id'],
])('rejects invalid cells without guessing a repair', (row, path) => {
  expect(() => readRows(`${row}\nEND_ROWS`, columns)).toThrow(`Row 1 has an invalid ${path} cell`);
});
