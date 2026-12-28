// The hero is the home page's first screen and its largest paint. A reader with no
// script, a person or an agent, must get the whole story from the server HTML: the
// measured number and where it comes from, what Terset is, every install line, and the
// same records as JSON and as Terset with their token counts. The text column never
// moves; only the panel animates, and its server HTML is the finished table.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { COUNTERS, benchTotals, compareTokens, formatCount } from '../../data/numbers.ts';
import { CRATE_NAME, GO_MODULE_PATH, INSTALL_COMMANDS, PYPI_NAME } from '../../data/site.ts';
import { SIZES } from '../../data/sizes.ts';
import { WORKED_EXAMPLE } from '../../data/worked-example.ts';
import { plain } from '../../lib/format.ts';
import { HERO_PROOF, Hero, savedShare } from './Hero.tsx';

// The hero's links need a router; a plain anchor is enough for its markup.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, hash, children }: { readonly to: string; readonly hash?: string; readonly children: ReactNode }) => createElement('a', { href: hash === undefined ? to : `${to}#${hash}` }, children),
}));

const HOME_CSS = readFileSync(new URL('../../styles/home.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '');
const HTML = renderToStaticMarkup(createElement(Hero));
const unescape = (html: string): string => html.replace(/<[^>]+>/gu, '').replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#x27;', "'");
/** The hero as plain text, the way a reader with no script and no styles gets it. */
const TEXT = unescape(HTML);
const H1 = unescape(/<h1\b[^>]*>([\s\S]*?)<\/h1>/u.exec(HTML)?.[1] ?? '');
/** CSS rules as [selector, body] pairs. Rules inside an at-rule keep only their own selector. */
const RULES = [...HOME_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].map((match) => [(match[1] ?? '').trim(), match[2] ?? ''] as const);

describe('the hero title', () => {
  it('is the measured saving against compact JSON, in the words the benchmark uses', () => {
    const bench = COUNTERS?.o200k;
    if (bench === undefined || HERO_PROOF === null) throw new Error('The hero needs measured counts');
    const totals = benchTotals(bench);
    expect(HERO_PROOF.vsJson).toBe(savedShare(totals.terset, totals.json));
    expect(H1).toBe(`${compareTokens(totals.terset, totals.json, 'JSON')}.`);
    expect([...HTML.matchAll(/<h1\b/gu)]).toHaveLength(1);
  });

  it('says right under the install bar where the number comes from, and links every case', () => {
    if (HERO_PROOF === null) throw new Error('The hero needs measured counts');
    expect(TEXT).toContain(`Total over ${formatCount(HERO_PROOF.cases)} benchmark cases with the o200k_base tokenizer, rules line included.`);
    if (HERO_PROOF.vsToon !== null) expect(TEXT).toContain(`${HERO_PROOF.vsToon} fewer than TOON.`);
    expect(HTML).toMatch(/<a href="\/benchmark">See every case/u);
    expect(HTML.indexOf('class="hero-fn"')).toBeGreaterThan(HTML.indexOf('class="ib"'));
  });

  it('rounds the saving to one decimal with no sign', () => {
    expect(savedShare(27_742, 58_808)).toBe('52.8%');
    expect(savedShare(50, 100)).toBe('50.0%');
  });
});

describe('the hero in the server HTML', () => {
  it('says what Terset is right after the title, before the install line', () => {
    expect(TEXT.indexOf('Terset sends JSON records')).toBeGreaterThan(TEXT.indexOf(H1));
    expect(TEXT.indexOf('Terset sends JSON records')).toBeLessThan(TEXT.indexOf(INSTALL_COMMANDS.pnpm));
  });

  it('carries the install line for all four languages, pnpm first', () => {
    expect(TEXT).toContain(INSTALL_COMMANDS.pnpm);
    expect(TEXT).toContain(`pip install ${PYPI_NAME}`);
    expect(TEXT).toContain(`cargo add ${CRATE_NAME}`);
    expect(TEXT).toContain(`go get ${GO_MODULE_PATH}`);
    expect(HTML).toContain('go get github.com/<wbr/>stackdeckhq/<wbr/>terset-go');
    expect(TEXT.indexOf(INSTALL_COMMANDS.pnpm)).toBeLessThan(TEXT.indexOf(`pip install ${PYPI_NAME}`));
  });

  it('puts both calls to action right after the lead, before the install bar', () => {
    const tryAt = HTML.indexOf('href="/try"');
    const docsAt = HTML.indexOf('href="/docs"');
    expect(tryAt).toBeGreaterThan(HTML.indexOf('class="lead"'));
    expect(docsAt).toBeGreaterThan(tryAt);
    expect(docsAt).toBeLessThan(HTML.indexOf(INSTALL_COMMANDS.pnpm));
    expect(TEXT).toContain('Try your JSON');
    expect(TEXT).toContain('Read the docs');
  });

  it('shows the same records as compact JSON and as Terset, with the rules line', () => {
    expect(TEXT).toContain(WORKED_EXAMPLE.json);
    expect(TEXT).toContain(WORKED_EXAMPLE.rules);
    expect(TEXT).toContain(unescape(plain(WORKED_EXAMPLE.terset)));
  });

  it('states both measured counts, rules included, and the saving', () => {
    const { json, prompt } = SIZES.worked;
    expect(prompt).toBeLessThan(json);
    expect(TEXT).toContain(`${formatCount(json)} tokens as compact JSON, ${formatCount(prompt)} as Terset with its rules line. Counted with o200k_base.`);
  });

  it('serves the finished table, so a reader with no script or less motion gets the result', () => {
    expect(HTML).toMatch(/<figure class="hm" data-phase="terset"/u);
    expect(HTML).not.toContain('data-live');
    expect(TEXT).toContain(`${formatCount(SIZES.worked.prompt)} tokens`);
  });

  it('names no release as new', () => {
    expect(TEXT).not.toMatch(/new in/iu);
  });

  it('has one copy button, a radio group per choice and a legend for each', () => {
    expect([...HTML.matchAll(/<button\b[^>]*>/gu)]).toHaveLength(1);
    const radios = [...HTML.matchAll(/<input\b[^>]*type="radio"[^>]*>/gu)].map((match) => match[0]);
    const groups = new Map<string, string[]>();
    for (const radio of radios) {
      const name = /name="([^"]+)"/u.exec(radio)?.[1] ?? '';
      groups.set(name, [...(groups.get(name) ?? []), radio]);
    }
    expect([...groups.values()].map((group) => group.length)).toEqual([4, 2]);
    for (const group of groups.values()) expect(group.filter((radio) => radio.includes('checked'))).toHaveLength(1);
    expect(HTML).toContain('<legend class="sr">Install for</legend>');
    expect(HTML).toContain('<legend class="sr">Show the users as</legend>');
  });
});

describe('the hero styles', () => {
  it('runs no load animation and hides nothing in the text column', () => {
    const rules = RULES.filter(([selector]) => /\.(hero|ib)\b/u.test(selector));
    expect(rules.length).toBeGreaterThan(0);
    for (const [, body] of rules) {
      expect(body).not.toMatch(/animation(-name)?\s*:/u);
      expect(body).not.toMatch(/opacity:\s*0[;\s]/u);
      expect(body).not.toMatch(/visibility:\s*hidden/u);
    }
  });

  it('hides a panel layer only for the current phase, before hydration or with no script', () => {
    const hidden = RULES.filter(([selector, body]) => selector.includes('.hm') && /visibility:\s*hidden/u.test(body));
    expect(hidden.length).toBeGreaterThan(0);
    for (const [selector] of hidden) {
      for (const part of selector.split(/,(?![^(]*\))/u)) expect(part).toMatch(/data-phase|data-live|html:not\(\.js\)/u);
    }
    for (const [, body] of RULES.filter(([selector]) => selector.includes('.hm'))) expect(body).not.toMatch(/animation(-name)?\s*:/u);
  });

  it('never breaks code mid-word', () => {
    for (const [, body] of RULES.filter(([selector]) => /\.(hero|hm|ib)/u.test(selector))) expect(body).not.toMatch(/word-break:\s*break-all|overflow-wrap:\s*anywhere/u);
  });
});
