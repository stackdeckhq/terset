import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '@stackdeck/terset';
import { hash } from '../data.ts';
import type { Prompt } from '../formats.ts';
import type { Arm, Column, OutputTask } from './schema.ts';

const SHAPES = ['even', 'missing', 'awkward', 'nested'] as const;
const SIZES = [5, 25, 100];
export const SEEDS = [20261130, 20261131, 20261132, 20261133, 20261134];
export const END_LINE = 'END_ROWS';
export const SHARED_PROMPT = 'Write the records in the order given, with fields in the order described. Keep values and types. Omit absent fields. Return only the answer.';
export const ANSWER_PROMPTS = {
  json: 'Return a JSON array of objects.',
  terset: 'Return a Terset 1.5 list of records. Begin with [N] on its own line, where N is the number of records.\n\n' + RULES,
  rows: `Write one tab-separated row per record using the columns below, without repeating the header, then write ${END_LINE} on its own line. Keep absent cells blank, write "" for empty text, and use JSON quotes to escape text when needed.\n{{header}}`,
} satisfies Record<Arm, string>;

export function makeOutputPrompt(task: OutputTask, arm: Arm): Prompt {
  const instruction = ANSWER_PROMPTS[arm].replace('{{header}}', task.columns.map(column => column.path).join('\t'));
  return { system: `${SHARED_PROMPT}\n\n${instruction}`, user: task.input };
}

const BASE_COLUMNS: Column[] = [
  { path: 'id', type: 'string' },
  { path: 'quantity', type: 'number' },
  { path: 'active', type: 'boolean' },
];
const AWKWARD_NOTES = ['42', '', undefined, 'brass, small', 'mark "A"'];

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
      sentence += note === '' ? ' Its note is an empty string.' : ` Its note is the text ${JSON.stringify(note)}.`;
    }
    if (note === undefined && (shape === 'missing' || shape === 'awkward')) sentence += ' Its note is absent.';
    sentences.push(sentence);
    records.push(record);
  }
  return { id: `${shape}-${size}-${seed}`, columns, input: sentences.join('\n'), records };
}

export function serializeTasks(): string {
  const tasks = SHAPES.flatMap(shape => SIZES.flatMap(size => SEEDS.map(seed => generateTask(shape, size, seed))));
  return `[\n${tasks.map(task => JSON.stringify(task)).join(',\n')}\n]\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destination = process.argv[2] ?? fileURLToPath(new URL('../../data/output/', import.meta.url));
  const text = serializeTasks();
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, 'tasks.json'), text);
  console.log(`tasks.json: ${Buffer.byteLength(text)} bytes; SHA-256 ${hash(text)}`);
}
