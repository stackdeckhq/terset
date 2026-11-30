import { expect, it } from 'vitest';
import { z } from 'zod';
import { decode, encode } from '../formats.ts';
import { datasetSchema, questionSchema } from '../schema.ts';
import type { Question } from '../schema.ts';
import { score } from '../scoring.ts';
import { generateBudgets } from './generate.ts';

const integer = z.number().int();
const lineSchema = z.looseObject({
  code: z.string(), description: z.string(), unit: z.string(),
  quantity: integer, rate: integer, total: integer,
  notes: z.string().optional(),
  fringe: z.object({ rate: integer, amount: integer }).optional(),
});
const accountSchema = z.object({
  number: z.string(), name: z.string(), subtotal: integer, lines: z.array(lineSchema),
  payments: z.array(z.object({ stage: z.string(), amount: integer })).optional(),
});
const budgetSchema = z.object({
  title: z.string(), currency: z.string(), shootDays: integer, grandTotal: integer,
  categories: z.array(z.object({ name: z.string(), total: integer, accounts: z.array(accountSchema) })),
});
type Budget = z.infer<typeof budgetSchema>;

function capture(prompt: string, pattern: RegExp, index = 1): string {
  const value = pattern.exec(prompt)?.[index];
  if (value === undefined) throw new Error(`Unexpected budget prompt: ${prompt}`);
  return value;
}

function unique<T>(matches: T[]): T {
  expect(matches).toHaveLength(1);
  const [match] = matches;
  if (match === undefined) throw new Error('Missing budget match');
  return match;
}

function recompute({ type, prompt }: Question, { categories }: Budget): string {
  const accounts = categories.flatMap(category => category.accounts);
  const line = (code: string) => unique(accounts.flatMap(account => account.lines).filter(line => line.code === code));
  if (type === 'line-field') {
    const pattern = /^What is the (description|quantity|unit|rate|total) of line "(L[\d-]+)"\?$/;
    const field = capture(prompt, pattern);
    const code = capture(prompt, pattern, 2);
    return String(z.union([z.string(), integer]).parse(line(code)[field]));
  }
  if (type === 'fringe-field') {
    const code = capture(prompt, /^What is the fringe amount on line "(L[\d-]+)"\?$/);
    const fringe = line(code).fringe;
    if (!fringe) throw new Error('Missing fringe');
    return String(fringe.amount);
  }
  if (type === 'category-total') {
    const name = capture(prompt, /^What is the total for category "([^"]+)"\?$/);
    return String(unique(categories.filter(category => category.name === name)).total);
  }

  const number = capture(prompt, /account "(A\d+)"/);
  const { name, subtotal, lines } = unique(accounts.filter(account => account.number === number));
  switch (type) {
    case 'account-field':
      return capture(prompt, /^What is the (name|subtotal) of account "A\d+"\?$/) === 'name' ? name : String(subtotal);
    case 'line-count':
      expect(prompt).toBe(`How many lines are in account "${number}"?`);
      return String(lines.length);
    case 'line-sum':
      expect(prompt).toBe(`What is the sum of the line quantities in account "${number}"?`);
      return String(lines.map(line => line.quantity).reduce((sum, value) => sum + value, 0));
    case 'filtered-codes': {
      const pattern = /^List the line codes in document order for account "A\d+" where (unit is "[^"]+"|quantity is greater than \d+)\.$/;
      const condition = capture(prompt, pattern);
      const unit = /unit is "([^"]+)"/.exec(condition)?.[1];
      const codes = (unit === undefined
        ? lines.filter(line => line.quantity > Number(capture(condition, /greater than (\d+)/)))
        : lines.filter(line => line.unit === unit)).map(line => line.code);
      expect(codes.length).toBeGreaterThanOrEqual(1);
      expect(codes.length).toBeLessThanOrEqual(10);
      expect(codes.length).toBeLessThan(lines.length);
      return codes.join(',');
    }
    case 'largest-total':
      expect(prompt).toBe(`Which line code has the largest total in account "${number}"?`);
      return unique(lines.filter(line => lines.every(other => line.total >= other.total))).code;
    case 'first-code':
      expect(prompt).toBe(`What is the first line code in account "${number}"?`);
      return z.string().parse(lines[0]?.code);
    case 'last-code':
      expect(prompt).toBe(`What is the last line code in account "${number}"?`);
      return z.string().parse(lines[lines.length - 1]?.code);
    case 'notes-count':
      expect(prompt).toBe(`How many lines in account "${number}" have notes?`);
      return String(lines.filter(line => line.notes !== undefined).length);
    default:
      throw new Error(`Unknown budget question type: ${type}`);
  }
}

it('generates six deterministic documents with distinct titles and the intended line counts', () => {
  const suite = generateBudgets();
  expect(generateBudgets()).toEqual(suite);
  const datasets = z.array(datasetSchema).parse(suite.datasets);
  const budgets = datasets.map(dataset => budgetSchema.parse(dataset.data));
  expect(new Set(budgets.map(budget => budget.title)).size).toBe(6);
  expect(budgets.map(budget => budget.categories.flatMap(category => category.accounts).flatMap(account => account.lines).length))
    .toEqual([80, 300, 100, 110, 39, 150]);
});

it('preserves unique identifiers and exact totals across all three levels', () => {
  for (const dataset of generateBudgets().datasets) {
    const budget = budgetSchema.parse(dataset.data);
    const accounts = budget.categories.flatMap(category => category.accounts);
    const lines = accounts.flatMap(account => account.lines);
    expect(new Set(budget.categories.map(category => category.name)).size).toBe(budget.categories.length);
    expect(new Set(accounts.map(account => account.number)).size).toBe(accounts.length);
    expect(new Set(lines.map(line => line.code)).size).toBe(lines.length);
    expect(accounts.slice(0, 2).map(account => account.lines[0]?.description)).toEqual(['Crew allocation', 'Crew allocation']);
    for (const line of lines) {
      const base = line.quantity * line.rate;
      if (line.fringe) expect(line.fringe.amount * 100).toBe(base * line.fringe.rate);
      expect(line.total).toBe(base + (line.fringe?.amount ?? 0));
    }
    for (const account of accounts) {
      expect(account.subtotal).toBe(account.lines.reduce((sum, line) => sum + line.total, 0));
      if (account.payments) expect(account.payments.reduce((sum, payment) => sum + payment.amount, 0)).toBe(account.subtotal);
    }
    for (const category of budget.categories) {
      expect(category.total).toBe(category.accounts.reduce((sum, account) => sum + account.subtotal, 0));
    }
    expect(budget.grandTotal).toBe(budget.categories.reduce((sum, category) => sum + category.total, 0));
  }
});

it('keeps the uniform, sparse, small-account and multiple-list shapes distinct', () => {
  for (const dataset of generateBudgets().datasets) {
    const accounts = budgetSchema.parse(dataset.data).categories.flatMap(category => category.accounts);
    const lines = accounts.flatMap(account => account.lines);
    const notes = lines.filter(line => line.notes !== undefined).length;
    const fringes = lines.filter(line => line.fringe !== undefined).length;
    if (dataset.name === 'budget-notes') {
      expect(notes / lines.length).toBeCloseTo(0.3, 1);
    } else if (dataset.name === 'budget-fringe') {
      expect(fringes / lines.length).toBeCloseTo(0.4, 1);
      expect(notes).toBeGreaterThan(0);
      expect(notes).toBeLessThan(lines.length);
    } else {
      expect(notes).toBe(0);
      expect(fringes).toBe(0);
      expect(new Set(lines.map(line => Object.keys(line).join(','))).size).toBe(1);
    }
    if (dataset.name === 'budget-small-accounts') {
      expect(accounts.filter(account => account.lines.length === 0)).toHaveLength(3);
      expect(accounts.filter(account => account.lines.length === 1)).toHaveLength(6);
    }
    for (const account of accounts) {
      if (dataset.name === 'budget-payments') expect(account.payments).toHaveLength(2);
      else expect(account.payments).toBeUndefined();
    }
  }
});

it('recomputes every unique question from its prompt and document', () => {
  const { datasets, questions: generated } = generateBudgets();
  const questions = z.array(questionSchema).parse(generated);
  expect(questions).toHaveLength(180);
  expect(new Set(questions.map(question => question.id)).size).toBe(180);
  for (const { name, data } of datasets) {
    const budget = budgetSchema.parse(data);
    const selected = questions.filter(question => question.dataset === name);
    expect(selected).toHaveLength(30);
    expect(new Set(selected.map(question => question.prompt)).size).toBe(30);
    const kinds: Record<string, number> = {
      'line-field': 7, 'account-field': 4, 'category-total': 3, 'line-count': 4, 'line-sum': 3,
      'filtered-codes': 3, 'largest-total': 2, 'first-code': 2, 'last-code': 2,
    };
    if (name === 'budget-notes') Object.assign(kinds, { 'line-field': 5, 'notes-count': 2 });
    if (name === 'budget-fringe') Object.assign(kinds, { 'line-field': 5, 'notes-count': 1, 'fringe-field': 1 });
    const kindCounts = new Map<string, number>();
    for (const { type } of selected) kindCounts.set(type, (kindCounts.get(type) ?? 0) + 1);
    expect(Object.fromEntries(kindCounts)).toEqual(kinds);
    for (const question of selected) {
      expect(question.groundTruth, question.prompt).toBe(recompute(question, budget));
      expect(score(question.groundTruth, question), question.prompt).toBe(true);
      if (question.type === 'filtered-codes') expect(question.answerType).toBe('csv-list-ordered');
    }
    const lastCategory = budget.categories.at(-1)?.name ?? '';
    expect(selected.some(question => question.type === 'category-total' && question.prompt.includes(`"${lastCategory}"`))).toBe(true);
    const afterFirst = budget.categories[0]?.accounts[1]?.number ?? '';
    expect(selected.some(question => question.type === 'account-field' && question.prompt.includes(`"${afterFirst}"`))).toBe(true);
    if (name === 'budget-small-accounts') {
      const counts = selected.filter(question => question.type === 'line-count').map(question => question.groundTruth);
      expect(counts).toEqual(expect.arrayContaining(['0', '1']));
    }
  }
});

it.each(['json-compact', 'toon', 'terset'] as const)('round-trips every budget in %s', format => {
  for (const dataset of generateBudgets().datasets) {
    expect(decode(format, encode(format, dataset.data, '1.4')), dataset.name).toEqual(dataset.data);
  }
});
