import type { Dataset, Question } from '../schema.ts';

export const MIXED_ROWS_SEED = 20261128;
export const REFERENCE_DATE = '2026-11-28T00:00:00.000Z';

const datasetName = 'deploy-log';
const services = [
  { name: 'billing', team: 'payments' }, { name: 'search', team: 'discovery' },
  { name: 'auth', team: 'identity' }, { name: 'mailer', team: 'growth' }, { name: 'gateway', team: 'platform' },
] as const;
const names = ['Ana', 'Ben', 'Chen', 'Dara', 'Eli', 'Fay', 'Gus'] as const;
const statuses = ['ok', 'ok', 'ok', 'failed', 'rolled_back'] as const;
const durations = [2, 3, 5, 8, 13] as const;
const shiftAt = new Set([12, 24, 37, 49, 61, 74, 86, 99]);
const noteAt = new Map([[19, 'Change freeze starts'], [43, 'Change freeze ends'], [67, 'Load test window'], [92, 'Quarter close']]);

type Approver = { user_id: string; name: typeof names[number] };
type DeployEvent = {
  event_id: string; seq: number; index: number; env: 'prod' | 'staging';
  status: typeof statuses[number]; duration_min: number;
  service: typeof services[number]; approvers: Approver[];
};
type Shift = { shift_id: number; index: number };
type Note = { note_id: number; index: number; note: string };
type DeployRow = DeployEvent | Shift | Note;
type MixedRows = { datasets: Dataset[]; questions: Question[] };

// Mulberry32. Each generation starts with a fresh copy of the seed.
function randomSource(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Missing generated value');
  return value;
}

export function generateDeployRows(): DeployRow[] {
  const rand = randomSource(MIXED_ROWS_SEED);
  const pick = <T>(list: readonly T[]): T => required(list[Math.floor(rand() * list.length)]);
  const drawHex = () => Array.from({ length: 8 }, () => '0123456789abcdef'.charAt(Math.floor(rand() * 16))).join('');
  // Redraw ids that read as numbers, since some layouts must quote those and others need not.
  const hex = (): string => {
    let id = drawHex();
    while (/^\d+(?:e\d+)?$/.test(id)) id = drawHex();
    return id;
  };
  const people = names.map(name => ({ user_id: hex(), name }));

  const rows: DeployRow[] = [];
  let seq = 0;
  let shift = 0;
  let note = 0;
  for (let index = 1; index <= 100; index++) {
    if (shiftAt.has(index)) {
      rows.push({ shift_id: ++shift, index });
      continue;
    }
    const noteText = noteAt.get(index);
    if (noteText !== undefined) {
      rows.push({ note_id: ++note, index, note: noteText });
      continue;
    }
    const count = 1 + Math.floor(rand() * 3);
    const approvers: Approver[] = [];
    while (approvers.length < count) {
      const person = pick(people);
      if (!approvers.includes(person)) approvers.push(person);
    }
    rows.push({
      event_id: hex(), seq: ++seq, index, env: rand() < 0.6 ? 'prod' : 'staging',
      status: pick(statuses), duration_min: pick(durations), service: pick(services),
      approvers: approvers.map(person => ({ ...person })),
    });
  }
  if (rows.length !== 100 || seq !== 88) throw new Error(`Unexpected deploy log shape: ${rows.length} rows, ${seq} events`);
  return rows;
}

const instructions = 'A deploy event is a row with event_id. A shift change is a row with shift_id. '
  + 'Shift changes are numbered in log order starting at 1. After, before, and between refer to row position in the log. '
  + 'After means anywhere later in the log, through the end. Before means anywhere earlier in the log, from the start. '
  + 'Between excludes the two named rows.';

type Condition = { text: string; matches: (event: DeployEvent) => boolean };

// Service name and team identify the same service in this log. Use at most one per question.
const fieldConditions: Condition[][] = [
  services.flatMap(({ name, team }) => [
    { text: `a service with name "${name}"`, matches: event => event.service.name === name },
    { text: `a service with team "${team}"`, matches: event => event.service.team === team },
  ]),
  names.map(name => ({ text: `an approvers entry with name "${name}"`, matches: event => event.approvers.some(person => person.name === name) })),
  (['prod', 'staging'] as const).map(env => ({ text: `env equal to "${env}"`, matches: event => event.env === env })),
  [...new Set(statuses)].map(status => ({ text: `status equal to "${status}"`, matches: event => event.status === status })),
  durations.map(duration => ({ text: `duration_min equal to ${duration}`, matches: event => event.duration_min === duration })),
];

function combinations(fields: Condition[][], size: number): Condition[][] {
  if (size === 0) return [[]];
  return fields.flatMap((field, index) => {
    const tails = combinations(fields.slice(index + 1), size - 1);
    return field.flatMap(condition => tails.map(tail => [condition, ...tail]));
  });
}

function shuffled<T>(items: T[], rand: () => number): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [required(result[j]), required(result[i])];
  }
  return result;
}

type Scope = { position: string; events: DeployEvent[] };
type Candidate = { subject: string; conditionsText: string; matches: DeployEvent[]; canList: boolean };

function candidates(scopes: Scope[], filters: Condition[][], listMustIncludeFirst = false): Candidate[] {
  return scopes.flatMap(({ position, events }) => filters.flatMap(conditions => {
    const matches = events.filter(event => conditions.every(condition => condition.matches(event)));
    if (matches.length === 0) return [];
    const conditionsText = conditions.map(condition => condition.text).join(' and ');
    return [{ subject: `deploy events${position}`, conditionsText, matches,
      canList: matches.length <= 10 && (!listMustIncludeFirst || matches[0] === events[0]) }];
  }));
}

function positionalScopes(rows: DeployRow[], markers: (Shift | Note)[]) {
  function scope(position: string, start: number, end?: number): Scope {
    return { position: ` ${position}`, events: rows.slice(start, end).filter(row => 'event_id' in row) };
  }
  const label = (marker: Shift | Note, ordinal: number): string => 'shift_id' in marker
    ? `shift change #${ordinal}` : `the note "${marker.note}"`;
  return {
    after: markers.map((marker, index) => scope(`after ${label(marker, index + 1)}`, marker.index)),
    before: markers.map((marker, index) => scope(`before ${label(marker, index + 1)}`, 0, marker.index - 1)),
    between: markers.flatMap((marker, index) => markers.slice(index + 1).map((end, offset) => {
      const endOrdinal = index + offset + 2;
      const position = 'shift_id' in marker
        ? `between shift changes #${index + 1} and #${endOrdinal}`
        : `between ${label(marker, index + 1)} and ${label(end, endOrdinal)}`;
      return scope(position, marker.index, end.index - 1);
    })),
  };
}

function generateQuestions(rows: DeployRow[]): Question[] {
  // Sample questions on a separate stream so selection never changes the log.
  const rand = randomSource(MIXED_ROWS_SEED);
  const questions: Question[] = [];
  const shifts = positionalScopes(rows, rows.filter(row => 'shift_id' in row));
  const notes = positionalScopes(rows, rows.filter(row => 'note_id' in row));
  const all = [{ position: '', events: rows.filter(row => 'event_id' in row) }];
  const single = combinations(fieldConditions, 1);
  const pairs = combinations(fieldConditions, 2);
  const scoped = [[], ...single];

  function ask(type: string, prompt: string, answerType: 'integer' | 'csv-list-ordered', groundTruth: string): void {
    questions.push({ id: `mixed-${String(questions.length + 1).padStart(3, '0')}`, prompt: `${instructions} ${prompt}`,
      groundTruth, type, dataset: datasetName, answerType });
  }

  function sample(type: string, pool: Candidate[], counts: number, lists: number): void {
    const ordered = shuffled(pool, rand);
    const listQuestions = new Map<string, Candidate>();
    for (const candidate of ordered) {
      if (listQuestions.size === lists) break;
      if (!candidate.canList) continue;
      const ids = candidate.matches.map(event => event.event_id).join(',');
      if (!listQuestions.has(ids)) listQuestions.set(ids, candidate);
    }
    const listed = new Set(listQuestions.values());
    const countQuestions = ordered.filter(candidate => !listed.has(candidate)).slice(0, counts);
    if (countQuestions.length !== counts || listQuestions.size !== lists) throw new Error(`Too few questions for ${type}`);
    for (const { subject, conditionsText, matches } of countQuestions) {
      const ending = conditionsText ? `have ${conditionsText}` : 'are there';
      ask(type, `How many ${subject} ${ending}?`, 'integer', String(matches.length));
    }
    for (const [ids, { subject, conditionsText }] of listQuestions) {
      const ending = conditionsText ? ` that have ${conditionsText}` : '';
      ask(type, `List the event_id values in log order for ${subject}${ending}.`, 'csv-list-ordered', ids);
    }
  }

  // Positional lists after and between shifts exercise the first event after the opening marker.
  sample('after-shift', candidates(shifts.after, [...scoped, ...pairs], true), 14, 16);
  sample('before-shift', candidates(shifts.before, scoped), 12, 12);
  sample('between-shifts', candidates(shifts.between, scoped, true), 14, 12);
  for (const scope of shifts.after) {
    ask('first-after-shift', `What is the event_id of the first deploy event${scope.position}?`,
      'csv-list-ordered', required(scope.events[0]).event_id);
  }
  for (const scope of shifts.before) {
    ask('last-before-shift', `What is the event_id of the last deploy event${scope.position}?`,
      'csv-list-ordered', required(scope.events.at(-1)).event_id);
  }
  sample('after-note', candidates(notes.after, scoped), 8, 8);
  sample('before-note', candidates(notes.before, scoped), 8, 8);
  sample('between-notes', candidates(notes.between, scoped), 8, 8);
  sample('one-field', candidates(all, single), 16, 0);
  sample('two-fields', candidates(all, pairs), 12, 12);
  sample('three-fields', candidates(all, combinations(fieldConditions, 3)), 8, 8);
  return questions;
}

export function generateMixedRows(): MixedRows {
  const rows = generateDeployRows();
  return {
    datasets: [{ name: datasetName, description: 'Invented deploy events with shift changes and notes in log order.',
      data: { deploys: rows }, metadata: { supportsCSV: false, structureClass: 'mixed-rows', tabularEligibility: 0 } }],
    questions: generateQuestions(rows),
  };
}

export function serializeMixedRows({ datasets, questions }: MixedRows): Record<'datasets.json' | 'questions.json', string> {
  return { 'datasets.json': `${JSON.stringify(datasets, null, 2)}\n`, 'questions.json': `${JSON.stringify(questions, null, 2)}\n` };
}
