import { decode as decodeStrictTerset, readRows } from '@stackdeck/terset';
import { decode as decodeToon } from '@toon-format/toon';
import type { Response } from '../schema.ts';
import { recordsSchema, TOON_DECODE_OPTIONS } from './schema.ts';
import type { Arm, OutputTask, Records, Round } from './schema.ts';
import { readTerset } from './terset-lenient.ts';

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

// The rows reader drops one enclosing code fence. The other answers get
// the same allowance, so no arm fails on a fence that another arm survives.
export function stripFence(text: string): string {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2 || !/^```[\w-]*$/.test(lines[0]?.trim() ?? '') || lines.at(-1)?.trim() !== '```') return text;
  return lines.slice(1, -1).join('\n');
}

// The TOON rule text shows a named array, so a model may put the records
// under one name. That carries the same records as a root array.
function unwrapSingleArray(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const values = Object.values(value);
  return values.length === 1 && Array.isArray(values[0]) ? values[0] : value;
}

function isRecords(value: unknown): value is Records {
  return recordsSchema.safeParse(value).success;
}

export async function scoreAnswer(task: OutputTask, arm: Arm, answer: Pick<Response, 'text' | 'outputTokens'>,
  cutOff = false, round: Round = '2') {
  const recordCount = task.records.length;
  const base = { outputTokens: answer.outputTokens, recordCount, cutOff };
  const failed = { ...base, parsed: false, exact: false, recordsRight: 0, recordShare: 0 };
  if (cutOff) return { ...failed, error: 'Output limit reached' };
  let actual: Records;
  try {
    let value: unknown;
    switch (arm) {
      case 'json': value = JSON.parse(stripFence(answer.text)); break;
      case 'toon': value = unwrapSingleArray(decodeToon(stripFence(answer.text), TOON_DECODE_OPTIONS)); break;
      case 'terset': {
        const text = stripFence(answer.text);
        value = round === '1' ? decodeStrictTerset(text) : readTerset(text);
        break;
      }
      case 'rows': {
        const { readRows: readLegacyRows } = await import('./rows.ts');
        value = readLegacyRows(answer.text, task.columns);
        break;
      }
      case 'profile': value = readRows(answer.text, task.columns); break;
    }
    if (!isRecords(value)) throw new Error('Expected an array of records');
    actual = value;
  } catch (error) {
    return { ...failed, error: error instanceof Error ? error.message : 'Answer could not be read' };
  }
  const recordsRight = task.records.filter((record, index) => orderedEqual(record, actual[index])).length;
  return { ...base, parsed: true, exact: actual.length === recordCount && recordsRight === recordCount,
    recordsRight, recordShare: recordsRight / recordCount, error: null };
}
