// The verdict an agent can act on: when to use Terset, the numbers behind it, and when not to.
// Every figure comes from the bench file and the budgets file. agents.md, SKILL.md, llms.txt
// and the /agents page all read these lines, so they never drift apart.
import { PENDING_NOTE, benchTotals, compareTokens, formatCount } from './bench.ts';
import type { CaseRow, CaseSource } from './bench.ts';
import type { BudgetsAccuracyFile } from './budgets-accuracy.ts';
import { budgetsSaving, budgetsScoreRange } from './budgets.ts';
import { OLD_READER_LINE } from './versions.ts';

const lowerFirst = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** When to use Terset, in one line. Throws when a total or the budget scores stop backing it. */
export function verdictLine(bench: CaseSource, budgets: BudgetsAccuracyFile): string {
  const counts = budgets.offlineTokenTotals;
  const under = (value: number, ...others: readonly number[]): boolean => others.every((other) => value < other);
  if (!under(counts['terset-rules'], counts.toon, counts['json-compact'])) throw new Error('The budgets no longer back "fewer tokens in total"');
  if ('cases' in bench) {
    const totals = benchTotals(bench);
    if (!under(totals.terset, totals.toon, totals.json)) throw new Error('The sample totals no longer back "fewer tokens in total"');
  }
  budgetsScoreRange(budgets);
  return 'Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON, with scores the same within noise.';
}

/** The numbers behind the verdict, one line each. */
export function verdictNumbers(bench: CaseSource, budgets: BudgetsAccuracyFile): readonly string[] {
  const budgetLine = `On ${formatCount(budgets.datasets.length)} production budgets, Terset ${budgets.tersetFormat} with its rules sent ${budgetsSaving(budgets)}. Scores were ${budgetsScoreRange(budgets)} for every format, the same within noise.`;
  if (!('cases' in bench)) return [`Sample case counts are pending. ${PENDING_NOTE}`, budgetLine];
  const totals = benchTotals(bench);
  return [
    `Over ${formatCount(bench.cases.length)} sample cases, rules included: ${lowerFirst(compareTokens(totals.terset, totals.toon, "TOON's best"))} and ${lowerFirst(compareTokens(totals.terset, totals.json, 'compact JSON'))}.`,
    budgetLine,
  ];
}

/** "1.0% to 2.6%", or one figure when the losses agree. */
function lossRange(rows: readonly CaseRow[]): string {
  const changes = rows.map((row) => Math.round(((row.terset - row.toon) / row.toon) * 1000) / 10);
  const low = Math.min(...changes).toFixed(1);
  const high = Math.max(...changes).toFixed(1);
  return low === high ? `${high}%` : `${low}% to ${high}%`;
}

/** When to keep something else, from the data. */
export function verdictNotLines(bench: CaseSource): readonly string[] {
  const cases = 'cases' in bench ? bench.cases : [];
  const losses = cases.filter((row) => row.toon < row.terset);
  return [
    ...(losses.length === 0 ? [] : [`Terset is ${lossRange(losses)} larger than TOON's best on ${formatCount(losses.length)} of ${formatCount(cases.length)} sample cases: ${losses.map((row) => row.name).join('; ')}.`]),
    'Compact JSON can be smaller for config with no lists and for tiny data.',
    OLD_READER_LINE,
  ];
}
