// The verdict an agent can act on: when to use Terset, the numbers behind it, and when not to.
// Every figure comes from the bench file and the seed sweep, both in the default format.
// agents.md, SKILL.md, llms.txt and the /agents page all read these lines, so they never drift apart.
import { PENDING_NOTE, benchTotals, compareTokens, formatCount } from './bench.ts';
import type { CaseRow, CaseSource } from './bench.ts';
import type { SeedSweep } from './seed-sweep-schema.ts';
import { DEFAULT_FORMAT, OLD_READER_LINE } from './versions.ts';

const lowerFirst = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** When to use Terset, in one line. Throws when the sample totals stop backing it. */
export function verdictLine(bench: CaseSource): string {
  if ('cases' in bench) {
    const totals = benchTotals(bench);
    if (!(totals.terset < totals.toon && totals.terset < totals.json)) throw new Error('The sample totals no longer back "fewer tokens in total"');
  }
  return 'Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON.';
}

/** The seed sweep in one line: runs under TOON out of all runs. Throws when one run is not. */
export function sweepVerdictLine(sweep: SeedSweep): string {
  const runs = sweep.cases.length * sweep.seeds;
  const under = sweep.cases.reduce((sum, row) => sum + row.underToon, 0);
  if (under !== runs) throw new Error(`The sweep no longer backs "every run": ${String(under)} of ${String(runs)}`);
  return `Across ${formatCount(sweep.seeds)} new seeds for each of the ${formatCount(sweep.cases.length)} cases, Terset ${DEFAULT_FORMAT} used fewer tokens than TOON's best in ${formatCount(under)} of ${formatCount(runs)} runs.`;
}

/** The numbers behind the verdict, one line each. */
export function verdictNumbers(bench: CaseSource, sweep: SeedSweep): readonly string[] {
  if (!('cases' in bench)) return [`Sample case counts are pending. ${PENDING_NOTE}`];
  const totals = benchTotals(bench);
  return [
    `Over ${formatCount(bench.cases.length)} sample cases, rules included: ${lowerFirst(compareTokens(totals.terset, totals.toon, "TOON's best"))} and ${lowerFirst(compareTokens(totals.terset, totals.json, 'compact JSON'))}.`,
    sweepVerdictLine(sweep),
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
    'Compact JSON can tie Terset on tiny data, such as a short mixed-type array.',
    OLD_READER_LINE,
  ];
}
