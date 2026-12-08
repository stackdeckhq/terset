import { encode as tokenize } from 'gpt-tokenizer/encoding/o200k_base';

export interface Wire {
  text: string;
  rules: string;
  wireFormat?: 'terset' | 'json';
}

const NO_SPECIAL = new Set<string>();
export const countTokens = (text: string): number => tokenize(text, { disallowedSpecial: NO_SPECIAL }).length;
export const wireTokens = (wire: Wire): number => countTokens(wire.text) + countTokens(wire.rules);

export function withRules(base: Wire, text: string, extra: string): Wire {
  return text === base.text ? base : { text, rules: [base.rules, extra].filter(Boolean).join(' ') };
}

export function cheaper(base: Wire, candidate: Wire): Wire {
  return wireTokens(candidate) < wireTokens(base) ? candidate : base;
}
