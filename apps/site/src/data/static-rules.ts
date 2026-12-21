// staticRules() or rulesFor(): when one cached rules block pays for itself, for /benchmark and benchmark.md.
// Every figure comes from static-rules-results.json, which `pnpm static-rules` writes.
import raw from './static-rules-results.json' with { type: 'json' };
import type { StaticRulesCase, StaticRulesFile } from './static-rules-schema.ts';
import { formatCount } from './bench.ts';
import { listPhrase } from './workload.ts';

/** Typed without zod, so the browser skips it. data-check.ts proves it against StaticRulesFileSchema. */
export const STATIC_RULES = raw as StaticRulesFile;

export const STATIC_RULES_TITLE = 'staticRules() or rulesFor()';
export const STATIC_RULES_HEAD = ['Case', 'Compact JSON', 'Terset data', 'rulesFor()', 'Breaks even at', 'Ahead from'] as const;

/** The first result count where staticRules() plus that many Terset data blocks costs no more (even) and less (ahead) than compact JSON. Null when it never does. */
export type BreakEven = { readonly even: number; readonly ahead: number } | null;

export function breakEven(staticTokens: number, row: Pick<StaticRulesCase, 'json' | 'tersetData'>): BreakEven {
  const gap = row.json - row.tersetData;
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

export const STATIC_RULES_TABLE_NOTE = 'Tokens per result. Breaks even at is the first result where the default staticRules() plus Terset data for every result costs no more than the same results as compact JSON. Ahead from is the first result where it costs less.';

/** Break-even against compact JSON, grouped: the earliest group by count, later groups by name, then the cases that need many results or never break even. */
export function staticRulesLines(file: StaticRulesFile): readonly string[] {
  const total = file.cases.length;
  const groups = new Map<number, string[]>();
  const slow: string[] = [];
  const never: string[] = [];
  for (const row of file.cases) {
    const point = breakEven(file.staticRules.default, row);
    if (point === null) never.push(row.name);
    else if (point.even === point.ahead) groups.set(point.even, [...(groups.get(point.even) ?? []), row.name]);
    else slow.push(`${row.name} needs ${String(point.even)} results to break even and ${String(point.ahead)} to come out ahead.`);
  }
  const parts = [...groups.entries()].sort(([a], [b]) => a - b).map(([even, names], index) =>
    index === 0 ? `on the ${ordinal(even)} result on ${String(names.length)} of ${String(total)} ${total === 1 ? 'case' : 'cases'}` : `on the ${ordinal(even)} result on ${String(names.length)} (${names.join('; ')})`);
  const one = never.length === 1;
  return [
    ...(parts.length > 0 ? [`Against compact JSON, staticRules() sent once plus Terset data for each result breaks even ${listPhrase(parts)}.`] : []),
    ...slow,
    ...(never.length > 0 ? [`${listPhrase(never)} never ${one ? 'breaks' : 'break'} even: ${one ? 'its' : 'their'} Terset data is not smaller than ${one ? 'its' : 'their'} compact JSON.`] : []),
  ];
}

export function staticRulesNotes(file: StaticRulesFile): readonly string[] {
  const bare = file.cases.filter((row) => row.rulesFor === 0).map((row) => row.name);
  return [
    'These are uncached token counts in a single context. Prompt caching pulls break-even earlier, by an amount that depends on provider pricing.',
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
