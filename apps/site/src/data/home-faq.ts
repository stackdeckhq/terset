// The four questions the home page answers in its FAQ block.
// The page shows them and the FAQPage JSON-LD repeats them, so both read this one list.
// Every number comes from a committed data file. Node scripts read this module too
// (seo.ts is checked after the build), so it reads the JSON files directly, not numbers.ts.
import raw from './bench-results.json' with { type: 'json' };
import { benchTotals, formatCount } from './bench.ts';
import type { BenchFile } from './bench.ts';
import { CRATE_NAME, GO_MODULE_PATH, PACKAGE_NAME, PYPI_NAME } from './site.ts';
import { SWEEP } from './sweep.ts';
import { sweepVerdictLine } from './verdict.ts';
import { DEFAULT_FORMAT } from './versions.ts';

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

/** "17.2%": how much smaller `value` is than `base`. */
function fewer(value: number, base: number): string {
  return `${(Math.round((1 - value / base) * 1000) / 10).toFixed(1)}%`;
}

/** The sample totals and the seed sweep, in two sentences. */
export function tokensAnswer(bench: BenchFile): string {
  if (bench.status === 'pending') return sweepVerdictLine(SWEEP);
  const totals = benchTotals(bench);
  if (!(totals.terset < totals.json && totals.terset < totals.toon)) throw new Error('The sample totals no longer back "fewer tokens" in the home FAQ');
  const sample = `Over all ${formatCount(bench.cases.length)} sample cases, counted with ${bench.tokenizer}, Terset ${DEFAULT_FORMAT} sends ${fewer(totals.terset, totals.json)} fewer tokens than compact JSON and ${fewer(totals.terset, totals.toon)} fewer than TOON's best.`;
  return `${sample} ${sweepVerdictLine(SWEEP)}`;
}

export const HOME_FAQ: readonly FaqItem[] = [
  {
    question: 'What is Terset?',
    answer: 'Terset is a compact text format for JSON data in LLM prompts. It writes a list of records as one table with the keys written once, so a model reads the same data in fewer tokens. It decodes back to the same JSON.',
  },
  { question: 'How many tokens does Terset save?', answer: tokensAnswer(raw as BenchFile) },
  {
    question: 'Which languages can use it?',
    answer: `JavaScript and TypeScript (${PACKAGE_NAME} on npm), Python (${PYPI_NAME} on PyPI), Rust (${CRATE_NAME} on crates.io) and Go (${GO_MODULE_PATH}). All four read and write the same text.`,
  },
  {
    question: 'When should I keep JSON?',
    answer: 'When another parser reads the data, or when a model must write lists inside records or deep nesting. A small config with no lists saves little over compact JSON.',
  },
];
