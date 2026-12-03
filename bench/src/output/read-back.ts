// Round four: the model reads records in one format and writes them back as
// JSON. It measures whether a missing key, empty text and null stay apart.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode, rulesFor } from '@stackdeck/terset';
import { encode as encodeToon } from '@toon-format/toon';
import { hash } from '../data.ts';
import { PRIMERS } from '../formats.ts';
import type { Prompt } from '../formats.ts';
import type { Response } from '../schema.ts';
import { CELL_STATES, READ_ARMS, recordsSchema } from './schema.ts';
import type { CellCounts, CellState, Column, ReadArm, ReadTask, Records } from './schema.ts';
import { stripFence } from './score.ts';

export const READ_SHAPES = ['sparse', 'absent', 'empty', 'null', 'mixed', 'adjacent'] as const;
type Shape = typeof READ_SHAPES[number];
const SIZES = [5, 25, 100];
export const READ_SEEDS = [20261210, 20261211, 20261212, 20261213];
export const READ_TERSET_FORMAT = '1.5';
export const READ_DATA_URL = new URL('../../data/output-4/', import.meta.url);

// Every arm gets this system message. It names no format and says nothing
// about missing keys, empty text or null.
export const READ_PROMPT = 'The user message holds a list of records. Write the same records back as a JSON array of objects. Keep the record order, and keep every field and value exactly as given. Return only the JSON.';
// The one extra line of the read-terset-omit arm.
export const OMIT_LINE = 'For an absent field, omit the key, do not emit an empty string.';
export const READ_RULE = 'A record is right when it has the same keys and the same values as the source: a missing key stays missing, "" stays "" and null stays null. Key order is not scored. This round has no win rule.';

function encodeFor(arm: ReadArm, records: Records): string {
  switch (arm) {
    case 'read-json': return JSON.stringify(records);
    case 'read-toon': return encodeToon(records);
    case 'read-terset':
    case 'read-terset-omit': return encode(records, { format: READ_TERSET_FORMAT });
  }
}

/** The line sent right before the data: the format's primer, or the Terset rules fitted to the text. */
function primerFor(arm: ReadArm, data: string): string {
  if (arm === 'read-json') return PRIMERS['json-compact'];
  if (arm === 'read-toon') return PRIMERS.toon;
  return rulesFor(data);
}

export function makeReadPrompt(task: ReadTask, arm: ReadArm): Prompt {
  const data = encodeFor(arm, task.records);
  return {
    system: arm === 'read-terset-omit' ? `${READ_PROMPT} ${OMIT_LINE}` : READ_PROMPT,
    user: `${primerFor(arm, data)}\n${data}`,
  };
}

type Kind = 'text' | 'number' | 'boolean';
type Cell = string | number | boolean | null | undefined;
const TEXT_STATES: CellState[] = ['value', 'absent', 'empty', 'null'];
const TYPED_STATES: CellState[] = ['value', 'absent', 'null'];
// Put the all-missing, single and full rows first so even a five-record task has them.
const MASKS_3 = [0, 1, 2, 4, 7, 3, 5, 6];
const MASKS_4 = [0, 1, 6, 8, 15, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14];
// The first five pairs put a missing key next to "" and next to null, in both orders.
const PAIRS: [CellState, CellState][] = [
  ['absent', 'empty'], ['empty', 'absent'], ['null', 'absent'], ['absent', 'null'], ['absent', 'absent'],
  ['empty', 'null'], ['null', 'empty'], ['empty', 'empty'], ['null', 'null'], ['value', 'absent'],
  ['absent', 'value'], ['value', 'empty'], ['empty', 'value'], ['value', 'null'], ['null', 'value'], ['value', 'value'],
];
const NAMES = ['Ada', 'Ben', 'Chen', 'Dara', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kai', 'Lena'];
const ROLES = ['admin', 'ops', 'dev', 'sales'];
const CITIES = ['Lisbon', 'Oslo', 'Quito', 'Perth', 'Turin', 'Kyoto'];
const NOTES = ['on leave', 'new hire', 'part time', 'remote'];

const FIELDS = {
  // The README "See it" shape: some rows have no role, and few rows have a note.
  sparse: [['name', 'text'], ['role', 'text'], ['active', 'boolean'], ['logins', 'number'], ['note', 'text']],
  absent: [['name', 'text'], ['city', 'text'], ['score', 'number'], ['active', 'boolean']],
  empty: [['name', 'text'], ['city', 'text'], ['note', 'text']],
  null: [['name', 'text'], ['score', 'number'], ['active', 'boolean']],
  mixed: [['name', 'text'], ['city', 'text'], ['score', 'number'], ['active', 'boolean']],
  adjacent: [['first', 'text'], ['second', 'text'], ['count', 'number']],
} satisfies Record<Shape, [string, Kind][]>;

function pick<T>(items: readonly T[], index: number): T {
  const item = items[index % items.length];
  if (item === undefined) throw new Error('Empty list');
  return item;
}

function generateTask(shape: Shape, size: number, seed: number): ReadTask {
  let state = seed;
  function draw(max: number): number {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * max);
  }
  function value(field: string, kind: Kind): string | number | boolean {
    if (kind === 'number') return draw(500) + 1;
    if (kind === 'boolean') return draw(2) === 1;
    return pick(field === 'role' ? ROLES : field === 'city' ? CITIES : field === 'note' ? NOTES : NAMES, draw(12));
  }
  function cell(field: string, kind: Kind, cellState: CellState): Cell {
    // Draw for every cell, so a field's values do not depend on which rows hold a value.
    const drawn = value(field, kind);
    return cellState === 'value' ? drawn : cellState === 'empty' ? '' : cellState === 'null' ? null : undefined;
  }
  function states(index: number): CellState[] {
    const bit = (mask: number, field: number, off: CellState): CellState => mask & (1 << field) ? 'value' : off;
    switch (shape) {
      case 'sparse': {
        // Every fourth row is the README's Dara: no role, and a note.
        const dara = (index + seed) % 4 === 3;
        return ['value', dara ? 'absent' : 'value', 'value', 'value', dara || draw(6) === 0 ? 'value' : 'absent'];
      }
      case 'absent': return [0, 1, 2, 3].map(field => bit(pick(MASKS_4, index), field, 'absent'));
      case 'empty': return [0, 1, 2].map(field => bit(pick(MASKS_3, index), field, 'empty'));
      case 'null': return [0, 1, 2].map(field => bit(pick(MASKS_3, index), field, 'null'));
      case 'mixed': return [
        pick(TEXT_STATES, index + seed), pick(TEXT_STATES, index * 3 + 1 + seed),
        pick(TYPED_STATES, index + seed), pick(TYPED_STATES, index * 2 + 1 + seed),
      ];
      case 'adjacent': return [...pick(PAIRS, index), 'value'];
    }
  }

  const fields = FIELDS[shape];
  const records: Records = [];
  for (let index = 0; index < size; index++) {
    const record: Records[number] = { id: `u${seed % 100}-${index + 1}` };
    const rowStates = states(index);
    for (const [fieldIndex, [field, kind]] of fields.entries()) {
      const made = cell(field, kind, rowStates[fieldIndex] ?? 'absent');
      if (made !== undefined) record[field] = made;
    }
    records.push(record);
  }
  const columns: Column[] = [{ path: 'id', type: 'string' },
    ...fields.map(([path, kind]) => ({ path, type: kind === 'text' ? 'string' as const : kind }))];
  return { id: `${shape}-${size}-${seed}`, columns, records };
}

export function serializeReadTasks(): string {
  const tasks = READ_SHAPES.flatMap((shape, shapeIndex) => SIZES.flatMap((size, sizeIndex) => {
    // As in round three, rotate the extra seed so each shape has 10 tasks and each size has 20.
    const seeds = sizeIndex === shapeIndex % SIZES.length ? READ_SEEDS : READ_SEEDS.slice(0, 3);
    return seeds.map(seed => generateTask(shape, size, seed));
  }));
  return `[\n${tasks.map(task => JSON.stringify(task)).join(',\n')}\n]\n`;
}

function stateOf(record: Records[number], key: string): CellState {
  if (!Object.hasOwn(record, key)) return 'absent';
  const value = record[key];
  return value === '' ? 'empty' : value === null ? 'null' : 'value';
}

export function emptyCellCounts(): CellCounts {
  const row = () => ({ absent: 0, empty: 0, null: 0, value: 0 });
  return { from: { absent: row(), empty: row(), null: row(), value: row() }, valueChanged: 0, extraKeys: 0 };
}

/**
 * Scores a JSON answer against the task's records, by position. Cells are
 * counted only for records the answer holds, so an unread answer counts none.
 */
export function scoreReadAnswer(task: ReadTask, answer: Pick<Response, 'text' | 'outputTokens'>, cutOff = false) {
  const recordCount = task.records.length;
  const base = { outputTokens: answer.outputTokens, recordCount, cutOff };
  const failed = { ...base, parsed: false, exact: false, recordsRight: 0, recordShare: 0, cells: emptyCellCounts() };
  if (cutOff) return { ...failed, error: 'Output limit reached' };
  let actual: Records;
  try {
    const parsed = recordsSchema.safeParse(JSON.parse(stripFence(answer.text)));
    if (!parsed.success) throw new Error('Expected an array of records');
    actual = parsed.data;
  } catch (error) {
    return { ...failed, error: error instanceof Error ? error.message : 'Answer could not be read' };
  }
  const cells = emptyCellCounts();
  const fields = new Set(task.columns.map(column => column.path));
  let recordsRight = 0;
  for (const [index, expected] of task.records.entries()) {
    const written = actual[index];
    if (written === undefined) continue;
    let wrong = 0;
    for (const field of fields) {
      const from = stateOf(expected, field);
      const to = stateOf(written, field);
      cells.from[from][to]++;
      if (from !== to) wrong++;
      else if (from === 'value' && JSON.stringify(expected[field]) !== JSON.stringify(written[field])) {
        cells.valueChanged++;
        wrong++;
      }
    }
    const extra = Object.keys(written).filter(key => !fields.has(key)).length;
    cells.extraKeys += extra;
    if (wrong === 0 && extra === 0) recordsRight++;
  }
  return { ...base, parsed: true, exact: actual.length === recordCount && recordsRight === recordCount,
    recordsRight, recordShare: recordsRight / recordCount, cells, error: null };
}

const STATE_WORDS = { absent: 'missing', empty: '""', null: 'null', value: 'a value' } satisfies Record<CellState, string>;
const STATE_TITLES = {
  absent: 'Missing keys', empty: 'Empty text (`""`)', null: 'Null', value: 'Values',
} satisfies Record<CellState, string>;

/** One table per kind of source cell, showing what each arm's answers made of it. */
export function readReportLines(rows: readonly { arm: string; cells?: CellCounts | undefined }[]): string[] {
  const totals = new Map(READ_ARMS.map(arm => {
    const sum = emptyCellCounts();
    for (const row of rows) {
      if (row.arm !== arm || !row.cells) continue;
      for (const from of CELL_STATES) for (const to of CELL_STATES) sum.from[from][to] += row.cells.from[from][to];
      sum.valueChanged += row.cells.valueChanged;
      sum.extraKeys += row.cells.extraKeys;
    }
    return [arm, sum] as const;
  }));
  const lines: string[] = [];
  for (const from of CELL_STATES) {
    const others = CELL_STATES.filter(to => to !== from);
    const value = from === 'value';
    lines.push(`### ${STATE_TITLES[from]}`, '',
      `| Arm | Cells checked | Kept | ${others.map(to => `Became ${STATE_WORDS[to]}`).join(' | ')} |${value ? ' Changed | Extra keys |' : ''}`,
      `| --- | ---: | ---: | ${others.map(() => '---:').join(' | ')} |${value ? ' ---: | ---: |' : ''}`);
    for (const [arm, sum] of totals) {
      const row = sum.from[from];
      const checked = CELL_STATES.reduce((count, to) => count + row[to], 0);
      const kept = row[from] - (value ? sum.valueChanged : 0);
      lines.push(`| ${arm} | ${checked} | ${kept} | ${others.map(to => row[to]).join(' | ')} |${value ? ` ${sum.valueChanged} | ${sum.extraKeys} |` : ''}`);
    }
    lines.push('');
  }
  return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destination = process.argv[2] ?? fileURLToPath(READ_DATA_URL);
  const text = serializeReadTasks();
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, 'tasks.json'), text);
  console.log(`tasks.json: ${Buffer.byteLength(text)} bytes; SHA-256 ${hash(text)}`);
}
