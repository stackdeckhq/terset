// The hero is the home page's first screen and its largest paint. A reader with no
// script, a person or an agent, must get the whole story from the server HTML: what
// Terset is, both install lines, the same records before and after, and the measured
// token counts. Nothing in it may fade or slide in on load.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CRATE_NAME, INSTALL_COMMANDS, PYPI_NAME } from '../../data/site.ts';
import { SIZES } from '../../data/sizes.ts';
import { WORKED_EXAMPLE } from '../../data/worked-example.ts';
import { plain } from '../../lib/format.ts';
import { Hero } from './Hero.tsx';

// The hero's links need a router; a plain anchor is enough for its markup.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, hash, children }: { readonly to: string; readonly hash?: string; readonly children: ReactNode }) => createElement('a', { href: hash === undefined ? to : `${to}#${hash}` }, children),
}));

const HOME_CSS = readFileSync(new URL('../../styles/home.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '');
const HTML = renderToStaticMarkup(createElement(Hero));
/** The hero as plain text, the way a reader with no script and no styles gets it. */
const TEXT = HTML.replace(/<[^>]+>/gu, '')
  .replaceAll('&quot;', '"')
  .replaceAll('&amp;', '&')
  .replaceAll('&#x27;', "'");

describe('the hero in the server HTML', () => {
  it('says what Terset is before anything else', () => {
    expect(TEXT.indexOf('Terset turns a list of JSON records')).toBeGreaterThan(-1);
    expect(TEXT.indexOf('Terset turns a list of JSON records')).toBeLessThan(TEXT.indexOf('npm install'));
  });

  it('carries the install line for all three languages', () => {
    expect(TEXT).toContain(INSTALL_COMMANDS.npm);
    expect(TEXT).toContain(`pip install ${PYPI_NAME}`);
    expect(TEXT).toContain(`cargo add ${CRATE_NAME}`);
  });

  it('shows the same records as compact JSON and as Terset, with the rules line', () => {
    expect(TEXT).toContain(WORKED_EXAMPLE.json);
    expect(TEXT).toContain(WORKED_EXAMPLE.rules);
    for (const line of plain(WORKED_EXAMPLE.terset).split('\n')) expect(TEXT).toContain(line.replaceAll('&amp;', '&'));
  });

  it('states the measured counts, rules included, and the saving', () => {
    const { json, data, prompt } = SIZES.worked;
    expect(prompt).toBeLessThan(json);
    expect(TEXT).toContain(`${String(json)} tokens`);
    expect(TEXT).toContain(`${String(prompt)} tokens`);
    expect(TEXT).toContain(`rules line ${String(prompt - data)}`);
    expect(TEXT).toContain(`${String(json - prompt)} fewer tokens than compact JSON`);
  });

  it('says where the gap to TOON is widest, then where TOON is smaller', () => {
    expect(TEXT).toContain(
      'The gap is widest where records are uneven or nested. Terset used 39.4% fewer tokens than TOON on UI text with uneven rows, 52.7% fewer on orders with line items and 61.3% fewer on the real USGS earthquake file. TOON is smaller in 0 of 11 cases.',
    );
  });

  it('mentions the write profile with its scope and result, and links the run and the docs', () => {
    expect(TEXT).toContain(
      'New in 0.8.0: the write profile, for records a model writes back. It covers flat records and one level of nested objects. In one run on invented records, the write profile used fewer output tokens than JSON on both models. See the run or read how it works.',
    );
    expect(HTML).toContain('href="/benchmark#writing"');
    expect(HTML).toContain('href="/docs#write"');
  });

  it('needs no script to show its content: no toggles, only copy buttons', () => {
    const buttons = [...HTML.matchAll(/<button\b[^>]*>/gu)].map((match) => match[0]);
    expect(buttons.length).toBe(3);
    for (const button of buttons) expect(button).not.toContain('aria-pressed');
  });
});

describe('the hero styles', () => {
  it('runs no load animation and hides nothing on first paint', () => {
    const rules = [...HOME_CSS.matchAll(/([^{}]+)\{([^}]*)\}/gu)].filter((match) => /\.(hero|ledger|lg-)/u.test(match[1] ?? ''));
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(rule[2]).not.toMatch(/animation(-name)?\s*:/u);
      expect(rule[2]).not.toMatch(/opacity:\s*0[;\s]/u);
      expect(rule[2]).not.toMatch(/visibility:\s*hidden/u);
    }
  });
});
