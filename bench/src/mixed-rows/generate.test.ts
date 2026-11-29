import { expect, it } from 'vitest';
import { decode, encode } from '../formats.ts';
import { score } from '../scoring.ts';
import { generateDeployRows, generateMixedRows } from './generate.ts';

it('generates unique questions with bounded answers in log order', () => {
  const { questions } = generateMixedRows();
  const rows = generateDeployRows();
  const positions = new Map(rows.flatMap((row, index) => 'event_id' in row ? [[row.event_id, index]] : []));

  expect(questions).toHaveLength(200);
  expect(new Set(questions.map(question => question.id)).size).toBe(200);
  expect(new Set(questions.map(question => question.prompt)).size).toBe(200);
  const counts = questions.filter(question => question.answerType === 'integer');
  const lists = questions.filter(question => question.answerType === 'csv-list-ordered');
  expect(counts).toHaveLength(100);
  expect(lists).toHaveLength(100);
  for (const question of counts) expect(question.groundTruth).toMatch(/^[1-9]\d*$/);
  for (const question of lists) {
    const ids = question.groundTruth.split(',');
    expect(ids.length).toBeGreaterThanOrEqual(1);
    expect(ids.length).toBeLessThanOrEqual(10);
    let previous = -1;
    for (const id of ids) {
      expect(id).toMatch(/^[a-f0-9]{8}$/);
      const index = positions.get(id) ?? -1;
      expect(index).toBeGreaterThan(previous);
      previous = index;
    }
    expect(score(question.groundTruth.toUpperCase(), question)).toBe(true);
  }
});

it('asks for the first deploy after each shift and includes those deploys in filtered positional answers', () => {
  const rows = generateDeployRows();
  const firstAfter = rows.flatMap((row, index) => {
    if (!('shift_id' in row)) return [];
    const next = rows.slice(index + 1).find(item => 'event_id' in item);
    if (!next) throw new Error('Missing deploy after shift change');
    return [next.event_id];
  });
  const { questions } = generateMixedRows();
  const direct = questions.filter(question => question.type === 'first-after-shift');
  expect(direct.map(question => question.groundTruth)).toEqual(firstAfter);

  const withFirst = questions.filter(question => {
    if (question.answerType !== 'csv-list-ordered') return false;
    const marker = question.prompt.match(/(?:after shift change #|between shift changes #)([1-8])\b/);
    const firstId = firstAfter[Number(marker?.[1]) - 1];
    return firstId !== undefined && question.groundTruth.split(',').includes(firstId);
  });
  expect(withFirst.length).toBeGreaterThanOrEqual(25);

  const afterShift = withFirst.filter(question => question.type === 'after-shift');
  expect(new Set(afterShift.map(question => question.groundTruth)).size).toBe(afterShift.length);
  expect(afterShift.some(question => question.prompt.includes('after shift change #1'))).toBe(true);
});

it('never generates an id that reads as a number, so no layout has to quote it', () => {
  const ids = generateDeployRows().flatMap(row => 'event_id' in row
    ? [row.event_id, ...row.approvers.map(person => person.user_id)] : []);
  for (const id of ids) expect(id).not.toMatch(/^\d+(?:e\d+)?$/);
});

it('names service fields in words that fit every layout, not as dotted header paths', () => {
  for (const { prompt } of generateMixedRows().questions) expect(prompt).not.toMatch(/service\.(?:name|team)/);
});

it('defines after and before as reaching the ends of the log', () => {
  const [question] = generateMixedRows().questions;
  expect(question?.prompt).toContain('After means anywhere later in the log, through the end.');
  expect(question?.prompt).toContain('Before means anywhere earlier in the log, from the start.');
});

it.each([
  ['json-compact', '1.2'], ['toon', '1.2'], ['terset', '1.2'], ['terset', '1.3'],
] as const)('preserves the mixed deploy log in %s with Terset format %s', (format, version) => {
  const { datasets: [dataset] } = generateMixedRows();
  if (!dataset) throw new Error('Missing deploy dataset');
  expect(decode(format, encode(format, dataset.data, version))).toEqual(dataset.data);
});
