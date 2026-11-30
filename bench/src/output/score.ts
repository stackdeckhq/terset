import { decode } from '@stackdeck/terset';
import type { Response } from '../schema.ts';
import { readRows } from './rows.ts';
import { recordsSchema } from './schema.ts';
import type { Arm, OutputTask, Records } from './schema.ts';

type Value = Records[number][string] | undefined;

function orderedEqual(expected: Value, actual: Value): boolean {
  if (Object.is(expected, actual)) return true;
  if (Array.isArray(expected) || Array.isArray(actual)) {
    return Array.isArray(expected) && Array.isArray(actual) && expected.length === actual.length
      && expected.every((item, index) => orderedEqual(item, actual[index]));
  }
  if (!expected || typeof expected !== 'object' || !actual || typeof actual !== 'object') return false;
  const expectedKeys = Object.keys(expected);
  const actualKeys = Object.keys(actual);
  return expectedKeys.length === actualKeys.length
    && expectedKeys.every((key, index) => key === actualKeys[index] && orderedEqual(expected[key], actual[key]));
}

function isRecords(value: unknown): value is Records {
  return recordsSchema.safeParse(value).success;
}

export function scoreAnswer(task: OutputTask, arm: Arm, answer: Pick<Response, 'text' | 'outputTokens'>, cutOff = false) {
  const recordCount = task.records.length;
  const base = { outputTokens: answer.outputTokens, recordCount, cutOff };
  const failed = { ...base, parsed: false, exact: false, recordsRight: 0, recordShare: 0 };
  if (cutOff) return { ...failed, error: 'Output limit reached' };
  let actual: Records;
  try {
    const value: unknown = arm === 'rows' ? readRows(answer.text, task.columns)
      : arm === 'json' ? JSON.parse(answer.text) : decode(answer.text);
    if (!isRecords(value)) throw new Error('Expected an array of records');
    actual = value;
  } catch (error) {
    return { ...failed, error: error instanceof Error ? error.message : 'Answer could not be read' };
  }
  const recordsRight = task.records.filter((record, index) => orderedEqual(record, actual[index])).length;
  return { ...base, parsed: true, exact: actual.length === recordCount && recordsRight === recordCount,
    recordsRight, recordShare: recordsRight / recordCount, error: null };
}
