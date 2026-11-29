import type { Dataset, Question } from '../schema.ts';

const SEED = 20261129;
const units = ['day', 'week', 'hour', 'kit', 'lot'] as const;
const descriptions = [
  'Crew allocation', 'Equipment hire', 'Material allowance', 'Delivery charge', 'Prep labor',
  'Overtime reserve', 'Consumable supplies', 'Consultation', 'Support labor', 'Travel allowance',
  'Service fee', 'Stock rental', 'Setup labor', 'Rehearsal support', 'Storage allowance',
];
const notes = [
  'Confirm the pickup window', 'Includes one replacement kit', 'Allow for a split call',
  'Subject to schedule changes', 'Share the delivery slot', 'Reserve an extra shift',
];
const fringeRates = [8, 12, 16, 20];
const departments = [
  { name: 'Preparation', accounts: ['Planning', 'Casting', 'Scouting', 'Previsualization', 'Read-throughs'] },
  { name: 'Principal Photography', accounts: ['Camera', 'Lighting', 'Location Sound', 'Art Department', 'Unit Transport'] },
  { name: 'Finishing', accounts: ['Picture Edit', 'Sound Edit', 'Color', 'Conform', 'Titles'] },
  { name: 'Delivery', accounts: ['Mastering', 'Localization', 'Quality Control'] },
];

type BudgetSpec = {
  name: string; title: string; currency: string; shootDays: number; description: string; lineCounts: number[][];
};
const specs = [
  {
    name: 'budget-uniform-80', title: 'Copper Rain on Vellan Moor', currency: 'CAD', shootDays: 12,
    description: 'A small budget with uniform line records.',
    lineCounts: [[12, 11, 8], [9, 7, 6], [9, 8, 10]],
  },
  {
    name: 'budget-uniform-300', title: 'The Orvellan Tide Atlas', currency: 'EUR', shootDays: 41,
    description: 'A larger budget with uniform line records and long accounts.',
    lineCounts: [[52, 14, 18], [43, 21, 16], [38, 22, 24], [19, 17, 16]],
  },
  {
    name: 'budget-notes', title: 'Lanterns for a Sable Finch', currency: 'GBP', shootDays: 16,
    description: 'A budget with notes on 30 percent of its lines.',
    lineCounts: [[20, 8, 7], [15, 9, 6], [13, 11, 11]],
  },
  {
    name: 'budget-fringe', title: 'Glass Orchard of Mirrowfen', currency: 'USD', shootDays: 21,
    description: 'A budget with fringe costs on 40 percent of its lines and occasional notes.',
    lineCounts: [[23, 10, 7], [18, 9, 6], [15, 11, 11]],
  },
  {
    name: 'budget-small-accounts', title: 'A Map of Quiet Cinders', currency: 'NZD', shootDays: 7,
    description: 'A budget with six one-line accounts and three empty accounts.',
    lineCounts: [[9, 1, 0, 1, 3], [7, 1, 1, 0, 4], [8, 1, 0, 1, 2]],
  },
  {
    name: 'budget-payments', title: 'The Yarrowglass Signal', currency: 'AUD', shootDays: 28,
    description: 'A budget with separate lists for lines and payments in each account.',
    lineCounts: [[28, 11, 9], [24, 13, 11], [23, 15, 16]],
  },
] satisfies BudgetSpec[];

type Line = {
  code: string; description: string; quantity: number; unit: typeof units[number]; rate: number; total: number;
  costClass?: string; notes?: string; fringe?: { rate: number; amount: number };
};
type Account = {
  number: string; name: string; lines: Line[]; subtotal: number;
  payments?: { stage: string; amount: number }[];
};
type Category = { name: string; accounts: Account[]; total: number; sectionCode?: string };
type Budget = {
  title: string; currency: string; shootDays: number; categories: Category[]; grandTotal: number; revision?: number;
};
type BudgetSuite = { datasets: Dataset[]; questions: Question[] };

// Mulberry32, as used by mixed-rows.
function randomSource(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Missing generated budget value');
  return value;
}

function sum<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}

// Sample a fixed number of distinct positions across the whole budget.
function samplePositions(size: number, count: number, random: () => number): Set<number> {
  const positions = new Set<number>();
  for (let index = 0; index < size && count > 0; index++) {
    if (random() * (size - index) < count) {
      positions.add(index);
      count--;
    }
  }
  return positions;
}

function generateBudget(spec: BudgetSpec, random: () => number): Budget {
  const pick = <T>(items: readonly T[]): T => required(items[Math.floor(random() * items.length)]);
  const size = sum(spec.lineCounts.flat(), count => count);
  const noteCount = spec.name === 'budget-notes' ? 30 : spec.name === 'budget-fringe' ? 22 : 0;
  const notesAt = samplePositions(size, noteCount, random);
  const fringeAt = samplePositions(size, spec.name === 'budget-fringe' ? 44 : 0, random);
  let lineIndex = 0;
  const categories = spec.lineCounts.map((counts, categoryIndex): Category => {
    const department = required(departments[categoryIndex]);
    const accounts = counts.map((count, accountIndex): Account => {
      const accountId = (categoryIndex + 1) * 100 + (accountIndex + 1) * 10;
      const lineNumbers = Array.from({ length: count }, (_, index) => index + 1);
      const lines = Array.from({ length: count }, (_, index): Line => {
        const [lineNumber] = lineNumbers.splice(Math.floor(random() * lineNumbers.length), 1);
        const quantity = 1 + Math.floor(random() * 12);
        const rate = 25 * (2 + Math.floor(random() * 39));
        const base = quantity * rate;
        const fringeRate = fringeAt.has(lineIndex) ? pick(fringeRates) : undefined;
        const fringe = fringeRate === undefined ? undefined : { rate: fringeRate, amount: base * fringeRate / 100 };
        const description = required(descriptions[index % descriptions.length]);
        const batch = Math.floor(index / descriptions.length) + 1;
        const line: Line = {
          code: `L${accountId}-${String(required(lineNumber)).padStart(2, '0')}`,
          description: batch === 1 ? description : `${description} batch ${batch}`,
          quantity, unit: pick(units), rate, total: base + (fringe?.amount ?? 0),
        };
        if (spec.name === 'budget-uniform-300') line.costClass = pick(['labor', 'hire', 'supplies']);
        if (notesAt.has(lineIndex)) line.notes = pick(notes);
        if (fringe) line.fringe = fringe;
        lineIndex++;
        return line;
      });
      const subtotal = sum(lines, line => line.total);
      const account: Account = { number: `A${accountId}`, name: required(department.accounts[accountIndex]), lines, subtotal };
      if (spec.name === 'budget-payments') {
        const deposit = sum(lines.slice(0, Math.floor(lines.length / 3)), line => line.total);
        account.payments = [{ stage: 'Deposit', amount: deposit }, { stage: 'Balance', amount: subtotal - deposit }];
      }
      return account;
    });
    const category: Category = { name: department.name, accounts, total: sum(accounts, account => account.subtotal) };
    if (spec.name === 'budget-small-accounts') category.sectionCode = `S${categoryIndex + 1}`;
    return category;
  });
  const budget: Budget = {
    title: spec.title, currency: spec.currency, shootDays: spec.shootDays,
    categories, grandTotal: sum(categories, category => category.total),
  };
  if (spec.name === 'budget-notes') budget.revision = 2;
  return budget;
}

function rankedLines(account: Account): Line[] {
  return account.lines.toSorted((a, b) => b.total - a.total);
}

function filteredCodes(account: Account, by: 'unit' | 'quantity'): { condition: string; codes: string[] } | undefined {
  const filters = by === 'unit'
    ? units.map(unit => ({ condition: `unit is "${unit}"`, matches: (line: Line) => line.unit === unit }))
    : [...new Set(account.lines.map(line => line.quantity - 1))].sort((a, b) => a - b)
      .map(minimum => ({ condition: `quantity is greater than ${minimum}`, matches: (line: Line) => line.quantity > minimum }));
  for (const { condition, matches } of filters) {
    const codes = account.lines.filter(matches).map(line => line.code);
    if (codes.length >= 1 && codes.length <= 10 && codes.length < account.lines.length) return { condition, codes };
  }
  return undefined;
}

function generateQuestions(dataset: string, budget: Budget): Question[] {
  const questions: Question[] = [];
  function ask(type: string, prompt: string, value: string | number, answerType?: Question['answerType']): void {
    questions.push({
      id: `${dataset}-${String(questions.length + 1).padStart(2, '0')}`, dataset, type, prompt,
      groundTruth: String(value), answerType: answerType ?? (typeof value === 'number' ? 'integer' : 'string'),
    });
  }

  const first = required(budget.categories[0]);
  const second = required(budget.categories[1]);
  const last = required(budget.categories.at(-1));
  const opening = required(first.accounts[0]);
  const afterOpening = required(first.accounts[1]);
  const middle = required(second.accounts[0]);
  const closing = required(last.accounts.at(-1));
  const accounts = budget.categories.flatMap(category => category.accounts);
  const endpoints = [opening, closing];
  const lines = accounts.flatMap(account => account.lines);
  const lineQuestion = (line: Line, field: 'description' | 'quantity' | 'unit' | 'rate' | 'total') => {
    ask('line-field', `What is the ${field} of line "${line.code}"?`, line[field]);
  };

  lineQuestion(required(opening.lines[1]), 'description');
  lineQuestion(required(afterOpening.lines[0]), 'quantity');
  lineQuestion(required(middle.lines[2]), 'unit');
  lineQuestion(required(closing.lines[0]), 'rate');
  lineQuestion(required(closing.lines.at(-1)), 'total');

  ask('account-field', `What is the name of account "${afterOpening.number}"?`, afterOpening.name);
  ask('account-field', `What is the subtotal of account "${opening.number}"?`, opening.subtotal);
  ask('account-field', `What is the name of account "${middle.number}"?`, middle.name);
  ask('account-field', `What is the subtotal of account "${closing.number}"?`, closing.subtotal);
  for (const category of [first, second, last]) {
    ask('category-total', `What is the total for category "${category.name}"?`, category.total);
  }

  const empty = accounts.find(account => account.lines.length === 0);
  for (const account of [opening, afterOpening, empty ?? middle, closing]) {
    ask('line-count', `How many lines are in account "${account.number}"?`, account.lines.length);
  }
  for (const account of [opening, middle, closing]) {
    ask('line-sum', `What is the sum of the line quantities in account "${account.number}"?`, sum(account.lines, line => line.quantity));
  }
  for (const [candidates, by] of [[first.accounts, 'quantity'], [second.accounts, 'unit'],
    [last.accounts.toReversed(), 'quantity']] as const) {
    const match = candidates.map(account => ({ account, filter: filteredCodes(account, by) })).find(({ filter }) => filter);
    const { account, filter } = required(match);
    const { condition, codes } = required(filter);
    ask('filtered-codes', `List the line codes in document order for account "${account.number}" where ${condition}.`,
      codes.join(','), 'csv-list-ordered');
  }

  const ranked = accounts.filter(account => account.lines.length > 1).flatMap(account => {
    const [largest, secondLargest] = rankedLines(account);
    if (!largest || largest.total === secondLargest?.total) return [];
    return [{ account, largest }];
  });
  for (const { account, largest } of [required(ranked[0]), required(ranked.at(-1))]) {
    ask('largest-total', `Which line code has the largest total in account "${account.number}"?`, largest.code);
  }
  for (const account of endpoints) {
    ask('first-code', `What is the first line code in account "${account.number}"?`, required(account.lines[0]).code);
    ask('last-code', `What is the last line code in account "${account.number}"?`, required(account.lines.at(-1)).code);
  }

  if (dataset === 'budget-notes' || dataset === 'budget-fringe') {
    const withNotes = accounts.filter(account => account.lines.some(line => line.notes !== undefined));
    const firstWithNotes = required(withNotes[0]);
    ask('notes-count', `How many lines in account "${firstWithNotes.number}" have notes?`,
      firstWithNotes.lines.filter(line => line.notes !== undefined).length);
    if (dataset === 'budget-notes') {
      const lastWithNotes = required(withNotes.at(-1));
      ask('notes-count', `How many lines in account "${lastWithNotes.number}" have notes?`,
        lastWithNotes.lines.filter(line => line.notes !== undefined).length);
    } else {
      const line = required(lines.findLast(line => line.fringe !== undefined));
      ask('fringe-field', `What is the fringe amount on line "${line.code}"?`, required(line.fringe).amount);
    }
  } else {
    lineQuestion(required(opening.lines.at(-1)), 'rate');
    lineQuestion(required(closing.lines[0]), 'description');
  }
  return questions;
}

export function generateBudgets(): BudgetSuite {
  const random = randomSource(SEED);
  const budgets = specs.map(spec => ({ ...spec, data: generateBudget(spec, random) }));
  return {
    datasets: budgets.map(({ name, description, data }) => ({
      name, description, data,
      metadata: { supportsCSV: false, structureClass: 'nested', tabularEligibility: 0 },
    })),
    questions: budgets.flatMap(({ name, data }) => generateQuestions(name, data)),
  };
}

export function serializeBudgets({ datasets, questions }: BudgetSuite): Record<'datasets.json' | 'questions.json', string> {
  return { 'datasets.json': `${JSON.stringify(datasets, null, 2)}\n`, 'questions.json': `${JSON.stringify(questions, null, 2)}\n` };
}
