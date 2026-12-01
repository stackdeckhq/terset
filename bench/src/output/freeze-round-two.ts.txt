import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RULES } from '@stackdeck/terset';
import { hash } from '../data.ts';
import { PRIMERS } from '../formats.ts';
import type { Prompt } from '../formats.ts';
import { roundSchema } from './schema.ts';
import type { Arm, Column, OutputTask, Round } from './schema.ts';

const SHAPES = ['even', 'missing', 'awkward', 'nested'] as const;
const SIZES = [5, 25, 100];
export const SEEDS = [20261130, 20261131, 20261132, 20261133, 20261134];
export const ROUND_TWO_SEEDS = [20261201, 20261202, 20261203, 20261204, 20261205];
export const END_LINE = 'END_ROWS';
// Every arm gets the same field names and types, so no arm has to guess a key.
export const SHARED_PROMPT = 'Write the records in the order given. Each record has these fields, in this order: {{fields}}. A dotted name is a field inside an object. Keep values and types. Omit absent fields. Return only the answer.';
const TYPE_WORDS = { string: 'text', number: 'number', boolean: 'true or false' } satisfies Record<Column['type'], string>;
export const ANSWER_PROMPTS = {
  json: 'Return a JSON array of objects.',
  toon: 'Return a TOON array of records.\n\n' + PRIMERS.toon,
  terset: 'Return a Terset 1.5 list of records. Begin with [N] on its own line, where N is the number of records.\n\n' + RULES,
  rows: `Write one tab-separated row per record using the columns below, without repeating the header, then write ${END_LINE} on its own line. Keep absent cells blank and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string.\n{{header}}`,
} satisfies Record<Arm, string>;

export function makeOutputPrompt(task: OutputTask, arm: Arm): Prompt {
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

function generateTask(shape: typeof SHAPES[number], size: number, seed: number): OutputTask {
  let state = seed;
  function draw(max: number): number {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * max);
  }

  const columns = [...BASE_COLUMNS];
  if (shape === 'nested') columns.push({ path: 'address.city', type: 'string' }, { path: 'address.zone', type: 'number' });
  if (shape === 'missing' || shape === 'awkward') columns.push({ path: 'note', type: 'string' });
  const sentences: string[] = [];
  const records: OutputTask['records'] = [];
  for (let index = 0; index < size; index++) {
    const id = `item-${seed % 100}-${index + 1}`;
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
      sentence += note === '' ? ' Its note is an empty string.' : ` Its note is the JSON string ${JSON.stringify(note)}.`;
    }
    if (note === undefined && (shape === 'missing' || shape === 'awkward')) sentence += ' Its note is absent.';
    sentences.push(sentence);
    records.push(record);
  }
  return { id: `${shape}-${size}-${seed}`, columns, input: sentences.join('\n'), records };
}

export function outputDataUrl(round: Round): URL {
  return new URL(round === '1' ? '../../data/output/' : '../../data/output-2/', import.meta.url);
}

export function serializeTasks(round: Round = '1'): string {
  const seeds = round === '1' ? SEEDS : ROUND_TWO_SEEDS;
  const tasks = SHAPES.flatMap(shape => SIZES.flatMap(size => seeds.map(seed => generateTask(shape, size, seed))));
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
