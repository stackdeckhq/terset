import { fittedRules } from '../../../packages/terset/src/cell-syntax.ts';
import type { RuleFeature } from '../../../packages/terset/src/cell-syntax.ts';
import { sentences17 } from '../../../packages/terset/src/format17-rules.ts';
import type { Question } from '../schema.ts';

const SHORT_RULES: Record<RuleFeature, string> = {
  table: 'Headers and rows use tabs.',
  empty: 'Blank = absent unless defaulted.',
  named: 'Extra cells are name=value. Omitted fields are absent.',
  breakRow: 'A short row uses only name=value cells.',
  quoted: 'JSON quotes mark text.',
  json: 'Nested cells use JSON.',
  id: 'Leading bare id means text.',
  keyed: 'name{N} maps N entries by @key.',
  nested: 'a.b means field b inside a.',
  path: 'a/b means field b inside a.',
  labeledCell: 'name=value may label its own column.',
  child: 'field[] uses a shared header and child rows indented one space.',
  childTag: 'A tab-space tag identifies the child field when several exist.',
  constCol: 'col==v gives every row v and consumes no cell.',
  seqCol: 'col+=s[,d] starts at s, steps by d (default +1), and consumes no cell.',
  templateCol: 'col~p*s restores prefix p and suffix s. col~p*m*s replaces | with m too.',
  defaultCol: 'col=v fills blank and omitted trailing cells with v.',
  nullableNested: 'a?.b=null makes a null.',
  iso: 'col@mask fills # digits in mask from each cell.',
  templateOne: 'col~p*s wraps cells with prefix p and suffix s.',
  templateMid: 'col~p*m*s wraps left|right with p, m, s.',
  inline: 'In {} and [], bare words are strings; true, false, null and numbers keep their types.',
  dict: '@dict lists terms inserted by ^0..^z (^^ = ^).',
};

export function variantRules(baseRules: string, choice: 'primer-short' | 'primer-precise'): string {
  const found = new Set<RuleFeature>();
  for (const [feature, original] of [...fittedRules, ...sentences17]) if (baseRules.includes(original)) found.add(feature);
  const short = [...found].map(feature => SHORT_RULES[feature]);
  if (choice === 'primer-precise') {
    short.push('Return the final value only. Use no explanation, Markdown or quotes.');
    if (baseRules.includes('Header a.b')) short.push('Count a as one top-level field even when its subfields are separate columns.');
    if (baseRules.includes('wraps cells as text')) short.push('Expand templates before matching exact text or timestamps.');
  }
  return short.join(' ');
}

const ANSWER_HINTS: Record<Question['answerType'], string> = {
  integer: 'Round a fractional result to the nearest whole number unless the question specifies another rounding rule.',
  number: 'Return one number.',
  string: 'Return the exact requested text.',
  date: 'Return the exact requested date.',
  boolean: 'Return true or false.',
  'csv-list-ordered': 'Return comma-separated items in the requested order.',
  'csv-list-unordered': 'Return comma-separated items.',
};

export function answerHint(question: Question): string {
  return ANSWER_HINTS[question.answerType];
}
