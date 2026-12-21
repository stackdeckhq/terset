// staticRules() or rulesFor(): when one shared rules block costs less than fitted rules on every result, for /benchmark and benchmark.md.
// Every figure comes from static-rules-results.json, which `pnpm static-rules` writes.
import raw from './static-rules-results.json' with { type: 'json' };
import type { StaticRulesCase, StaticRulesFile } from './static-rules-schema.ts';
import { formatCount } from './bench.ts';
import { listPhrase } from './workload.ts';

/** Typed without zod, so the browser skips it. data-check.ts proves it against StaticRulesFileSchema. */
export const STATIC_RULES = raw as StaticRulesFile;

export const STATIC_RULES_TITLE = 'staticRules() or rulesFor()';
export const STATIC_RULES_HEAD = ['Case', 'Compact JSON', 'Terset data', 'rulesFor()', 'Breaks even at', 'Ahead from'] as const;

/**
 * The first result count N where staticRules() sent once plus N Terset data blocks costs no more (even) and less (ahead)
 * than N Terset data blocks each sent with rulesFor(). The data cancels out, so this is staticTokens <= N * rulesFor.
 * Null when rulesFor() is empty, since staticRules() then only adds tokens.
 */
export type BreakEven = { readonly even: number; readonly ahead: number } | null;

export function breakEven(staticTokens: number, row: Pick<StaticRulesCase, 'rulesFor'>): BreakEven {
  const gap = row.rulesFor;
  if (gap <= 0) return null;
  return { even: Math.max(1, Math.ceil(staticTokens / gap)), ahead: Math.floor(staticTokens / gap) + 1 };
}

export function ordinal(value: number): string {
  const tens = value % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][value % 10] ?? 'th');
  return `${String(value)}${suffix}`;
}

export function staticRulesRows(file: StaticRulesFile): readonly (readonly string[])[] {
  return file.cases.map((row) => {
    const point = breakEven(file.staticRules.default, row);
    return [row.name, formatCount(row.json), formatCount(row.tersetData), formatCount(row.rulesFor), point === null ? 'never' : ordinal(point.even), point === null ? 'never' : ordinal(point.ahead)];
  });
}

export function staticRulesIntro(file: StaticRulesFile): string {
  const rules = file.cases.map((row) => row.rulesFor);
  return [
    `staticRules() is every reading rule in one block for a reusable system prompt: ${formatCount(file.staticRules.default)} tokens by default and ${formatCount(file.staticRules.readable)} with the readable profile.`,
    `rulesFor(text) fits the rules to one text: ${formatCount(Math.min(...rules))} to ${formatCount(Math.max(...rules))} tokens per case on the ${String(file.cases.length)} sample cases.`,
  ].join(' ');
}

export const STATIC_RULES_TABLE_NOTE = 'Tokens per result. Breaks even at is the first result where the default staticRules() sent once plus Terset data for every result costs no more than Terset data with rulesFor() on every result. Ahead from is the first result where it costs less. Compact JSON is shown for scale.';

/** Break-even against rulesFor() on every result: the range, then each result count with its cases, then exact ties and the cases that never break even. */
export function staticRulesLines(file: StaticRulesFile): readonly string[] {
  const total = file.cases.length;
  const groups = new Map<number, string[]>();
  const ties: string[] = [];
  const never: string[] = [];
  for (const row of file.cases) {
    const point = breakEven(file.staticRules.default, row);
    if (point === null) {
      never.push(row.name);
      continue;
    }
    groups.set(point.even, [...(groups.get(point.even) ?? []), row.name]);
    if (point.ahead !== point.even) ties.push(`${row.name} breaks even on the ${ordinal(point.even)} result and comes out ahead from the ${ordinal(point.ahead)}.`);
  }
  const sorted = [...groups.entries()].sort(([a], [b]) => a - b);
  const count = sorted.reduce((sum, [, names]) => sum + names.length, 0);
  const of = `${String(count)} of ${String(total)} ${total === 1 ? 'case' : 'cases'}`;
  const named = (even: number, names: readonly string[]): string => `${ordinal(even)} (${names.join('; ')})`;
  const first = sorted[0];
  const last = sorted.at(-1);
  const lead = 'Against rulesFor() on every result, staticRules() sent once breaks even';
  const summary = first === undefined || last === undefined ? [] : sorted.length === 1
    ? [`${lead} on the ${ordinal(first[0])} result on ${of} (${first[1].join('; ')}).`]
    : [`${lead} between the ${ordinal(first[0])} and ${ordinal(last[0])} result on ${of}.`, `By result: ${listPhrase(sorted.map(([even, names]) => named(even, names)))}.`];
  const one = never.length === 1;
  return [
    ...summary,
    ...ties,
    ...(never.length > 0 ? [`${listPhrase(never)} never ${one ? 'breaks' : 'break'} even: rulesFor() is empty for ${one ? 'it' : 'them'}, so staticRules() only adds tokens.`] : []),
  ];
}

export const STATIC_RULES_CACHE_NOTE = 'These are uncached token counts in a single context. Prompt caching does not change token counts. Whether it moves the break-even in dollars depends on the provider’s cache pricing and on the cached prefix meeting its minimum length and getting cache hits across calls.';

export function staticRulesNotes(file: StaticRulesFile): readonly string[] {
  const bare = file.cases.filter((row) => row.rulesFor === 0).map((row) => row.name);
  return [
    STATIC_RULES_CACHE_NOTE,
    `For small objects where rulesFor() returns nothing, skip staticRules() and send the data alone.${bare.length > 0 ? ` Here that is ${listPhrase(bare)}.` : ''}`,
  ];
}

const markdownRow = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

export function staticRulesMarkdown(file: StaticRulesFile): readonly string[] {
  return [
    `## ${STATIC_RULES_TITLE}`,
    `${file.tokenizer} tokens. ${staticRulesIntro(file)}`,
    [markdownRow(STATIC_RULES_HEAD), markdownRow(['---', ...STATIC_RULES_HEAD.slice(1).map(() => '---:')]), ...staticRulesRows(file).map(markdownRow)].join('\n'),
    STATIC_RULES_TABLE_NOTE,
    staticRulesLines(file).map((line) => `- ${line}`).join('\n'),
    ...staticRulesNotes(file),
  ];
}
