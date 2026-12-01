import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RULES, writePrompt } from '@stackdeck/terset';
import { hash } from '../data.ts';
import { PRIMERS } from '../formats.ts';
import type { Prompt } from '../formats.ts';
import { roundSchema } from './schema.ts';
import type { Arm, Column, OutputTask, Round } from './schema.ts';

const SHAPES = ['even', 'missing', 'awkward', 'nested'] as const;
const ROUND_THREE_SHAPES = [...SHAPES, 'optional', 'lookalike'] as const;
const SIZES = [5, 25, 100];
export const SEEDS = [20261130, 20261131, 20261132, 20261133, 20261134];
export const ROUND_TWO_SEEDS = [20261201, 20261202, 20261203, 20261204, 20261205];
export const ROUND_THREE_SEEDS = [20261206, 20261207, 20261208, 20261209];
export const END_LINE = 'END_ROWS';
// Every arm gets the same field names and types, so no arm has to guess a key.
export const SHARED_PROMPT = 'Write the records in the order given. Each record has these fields, in this order: {{fields}}. A dotted name is a field inside an object. Keep values and types. Omit absent fields. Return only the answer.';
const TYPE_WORDS = { string: 'text', number: 'number', boolean: 'true or false' } satisfies Record<Column['type'], string>;
export const ANSWER_PROMPTS = {
  json: 'Return a JSON array of objects.',
  toon: 'Return a TOON array of records.\n\n' + PRIMERS.toon,
  terset: 'Return a Terset 1.5 list of records. Begin with [N] on its own line, where N is the number of records.\n\n' + RULES,
  rows: `Write one tab-separated row per record using the columns below, without repeating the header, then write ${END_LINE} on its own line. Keep absent cells blank and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string.\n{{header}}`,
} satisfies Record<Exclude<Arm, 'profile'>, string>;

export function makeOutputPrompt(task: OutputTask, arm: Arm): Prompt {
  if (arm === 'profile') return { system: writePrompt(task.columns), user: task.input };
  const instruction = ANSWER_PROMPTS[arm].replace('{{header}}', task.columns.map(column => column.path).join('\t'));
  const fields = task.columns.map(column => `${column.path} (${TYPE_WORDS[column.type]})`).join(', ');
  return { system: `${SHARED_PROMPT.replace('{{fields}}', fields)}\n\n${instruction}`, user: task.input };
}

const BASE_COLUMNS: Column[] = [
  { path: 'id', type: 'string' },
  { path: 'quantity', type: 'number' },
  { path: 'active', type: 'boolean' },
];
const AWKWARD_NOTES = ['42', '', undefined, 'brass, small', 'mark "A"', 'two\nlines', 'left\tright'];
const OPTIONAL_COLUMNS: Column[] = [
  { path: 'note', type: 'string' }, { path: 'quantity', type: 'number' }, { path: 'active', type: 'boolean' },
];
// Put the empty, singleton and full masks first so even a five-record task has them.
const OPTIONAL_MASKS = [0, 1, 2, 4, 7, 3, 5, 6];
const LOOKALIKE_FIELDS = ['label', 'note', 'code'] as const;
const LOOKALIKE_TEXT = [
  '42', '007', '1e3', '-0', 'true', 'false', 'null', '', ' leading', 'trailing ', 'mark "A"', '"start', END_LINE,
];

function textSentence(field: string, value: string): string {
  return value === '' ? ` Its ${field} is an empty string.` : ` Its ${field} is the JSON string ${JSON.stringify(value)}.`;
}

function generateTask(shape: typeof ROUND_THREE_SHAPES[number], size: number, seed: number): OutputTask {
  let state = seed;
  function draw(max: number): number {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * max);
  }

  const columns: Column[] = shape === 'optional' ? [{ path: 'id', type: 'string' }, ...OPTIONAL_COLUMNS]
    : shape === 'lookalike' ? [{ path: 'id', type: 'string' }, ...LOOKALIKE_FIELDS.map(path => ({ path, type: 'string' as const }))]
      : [...BASE_COLUMNS];
  if (shape === 'nested') columns.push({ path: 'address.city', type: 'string' }, { path: 'address.zone', type: 'number' });
  if (shape === 'missing' || shape === 'awkward') columns.push({ path: 'note', type: 'string' });
  const sentences: string[] = [];
  const records: OutputTask['records'] = [];
  for (let index = 0; index < size; index++) {
    const id = `item-${seed % 100}-${index + 1}`;
    if (shape === 'optional') {
      const mask = OPTIONAL_MASKS[index % OPTIONAL_MASKS.length] ?? 0;
      const record: OutputTask['records'][number] = { id };
      if (mask & 1) record.note = `tray ${draw(40) + 1}`;
      if (mask & 2) record.quantity = draw(500) + 1;
      if (mask & 4) record.active = draw(2) === 1;
      let sentence = `The item has id ${id}.`;
      sentence += typeof record.note === 'string' ? textSentence('note', record.note) : ' Its note is absent.';
      sentence += record.quantity === undefined ? ' Its quantity is absent.' : ` Its quantity is ${JSON.stringify(record.quantity)}.`;
      sentence += record.active === undefined ? ' Its active is absent.' : ` Its active is ${JSON.stringify(record.active)}.`;
      sentences.push(sentence);
      records.push(record);
      continue;
    }
    if (shape === 'lookalike') {
      const record: OutputTask['records'][number] = { id };
      let sentence = `The item has id ${id}.`;
      for (const [fieldIndex, field] of LOOKALIKE_FIELDS.entries()) {
        const offset = (seed + index * LOOKALIKE_FIELDS.length + fieldIndex) % LOOKALIKE_TEXT.length;
        const value = LOOKALIKE_TEXT[offset] ?? '';
        record[field] = value;
        sentence += textSentence(field, value);
      }
      sentences.push(sentence);
      records.push(record);
      continue;
    }
    const quantity = draw(500) + 1;
    const active = draw(2) === 1;
    const record: OutputTask['records'][number] = { id, quantity, active };
    let sentence = `The item has id ${id}, quantity ${quantity}, and active set to ${active ? 'true' : 'false'}.`;
    if (shape === 'nested') {
      const city = `Grid-${draw(40) + 1}`;
      const zone = draw(9) + 1;
      record.address = { city, zone };
      sentence += ` Its address has city ${city} and zone ${zone}.`;
    }
    const note = shape === 'awkward' ? AWKWARD_NOTES[(index + seed) % AWKWARD_NOTES.length]
      : shape === 'missing' && (index + seed) % 3 === 0 ? `tray ${draw(40) + 1}` : undefined;
    if (note !== undefined) {
      record.note = note;
      sentence += textSentence('note', note);
    }
    if (note === undefined && (shape === 'missing' || shape === 'awkward')) sentence += ' Its note is absent.';
    sentences.push(sentence);
    records.push(record);
  }
  return { id: `${shape}-${size}-${seed}`, columns, input: sentences.join('\n'), records };
}

export function outputDataUrl(round: Round): URL {
  return new URL(round === '1' ? '../../data/output/' : `../../data/output-${round}/`, import.meta.url);
}

export function serializeTasks(round: Round = '1'): string {
  const seeds = round === '1' ? SEEDS : round === '2' ? ROUND_TWO_SEEDS : ROUND_THREE_SEEDS;
  const shapes = round === '3' ? ROUND_THREE_SHAPES : SHAPES;
  const tasks = shapes.flatMap((shape, shapeIndex) => SIZES.flatMap((size, sizeIndex) => {
    // Rotate the extra seed so each shape has 10 tasks and each size has 20.
    const cellSeeds = round === '3' && sizeIndex !== shapeIndex % SIZES.length ? seeds.slice(0, 3) : seeds;
    return cellSeeds.map(seed => generateTask(shape, size, seed));
  }));
  return `[\n${tasks.map(task => JSON.stringify(task)).join(',\n')}\n]\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    options: { round: { type: 'string' } }, args: process.argv.slice(2), allowPositionals: true,
  });
  const round = roundSchema.parse(values.round ?? '1');
  const destination = positionals[0] ?? fileURLToPath(outputDataUrl(round));
  const text = serializeTasks(round);
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, 'tasks.json'), text);
  console.log(`tasks.json: ${Buffer.byteLength(text)} bytes; SHA-256 ${hash(text)}`);
}
