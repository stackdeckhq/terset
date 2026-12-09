// Step 6 follows the chart's counter tab: the headline, its tag, its line and the six
// orders all come from the picked counter's data. The server renders o200k_base, and
// every other tab's text sits hidden in the same cell, so a switch moves nothing.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Trio } from '../../data/bench-schema.ts';
import { BENCH, BENCH_FILE, CLAUDE, CLAUDE_FILE, COUNTERS, PRICES, buildCounters, formatCount, pct, underJson, underToon } from '../../data/numbers.ts';
import type { Counter, Counters } from '../../data/numbers.ts';
import { StepBench, benchViews } from './StepBench.tsx';

// The step's one link needs a router; a plain anchor is enough for its markup.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, hash, children }: { readonly to: string; readonly hash?: string; readonly children: ReactNode }) => createElement('a', { href: hash === undefined ? to : `${to}#${hash}` }, children),
}));

const HOME_CSS = readFileSync(new URL('../../styles/home.css', import.meta.url), 'utf8');

// Both committed counters, built from the files so the Claude tab is ready even
// while the site shows o200k_base only.
function ready(): Counters & { readonly claude: Counter } {
  const counters = buildCounters(BENCH_FILE, CLAUDE_FILE, PRICES);
  if (counters === null || counters.claude === null) throw new Error('the bench or the Claude counts are pending');
  return { ...counters, claude: counters.claude };
}

describe('step 6 views', () => {
  it('gives each tab the headline, tag, line and six orders of its own counter', () => {
    const counters = ready();
    const views = benchViews(BENCH, counters);
    expect(views.map((view) => view.id)).toEqual(['o200k', 'claude']);
    for (const view of views) {
      const counter = counters[view.id];
      const total = counter.cases.length;
      expect(view.headline.title).toBe(`Fewer tokens than TOON in ${String(underToon(counter))} of ${String(total)} cases.`);
      expect(view.headline.line).toBe(`Fewer than compact JSON in ${String(underJson(counter))} of ${String(total)}.`);
      expect(view.orders).toEqual(counter.samples.orders);
    }
    const [open, claude] = views;
    expect(open?.headline).toEqual({ title: 'Fewer tokens than TOON in 11 of 11 cases.', tag: 'OpenAI tokenizer', line: 'Fewer than compact JSON in 10 of 11.' });
    expect(claude?.headline).toEqual({ title: 'Fewer tokens than TOON in 10 of 11 cases.', tag: 'Claude Opus 5.5, Terset 1.6', line: 'Fewer than compact JSON in 10 of 11.' });
    expect(open?.orders).toEqual(BENCH.status === 'ready' ? BENCH.samples.orders : null);
    expect(claude?.orders).toEqual(counters.claude.samples.orders);
    expect(open?.foot).toContain('The six orders above use o200k_base.');
    expect(claude?.foot).toContain("The six orders above use Claude's token count.");
  });

  it('shows one view, o200k_base only, while the Claude counts are pending', () => {
    const views = benchViews(BENCH, { ...ready(), claude: null });
    expect(views.map((view) => view.id)).toEqual(['o200k']);
    expect(views[0]?.ordersLabel).toBe('Tokens for the six orders');
  });

  it('shows pending while the bench is pending', () => {
    const views = benchViews(BENCH, null);
    expect(views.map((view) => [view.id, view.orders, view.headline.tag, view.headline.line])).toEqual([['o200k', null, null, null]]);
  });
});

describe('step 6 markup', () => {
  const html = renderToStaticMarkup(createElement(StepBench)).replaceAll('&#x27;', "'");

  const trio = (orders: Trio): readonly string[] => [formatCount(orders.terset), `${pct(orders.terset, orders.json)} against JSON`, formatCount(orders.json), formatCount(orders.toon)];

  it('renders only the o200k_base view, with no hidden Claude tab, while the Claude counts are not on the current format', () => {
    expect(CLAUDE.status).toBe('pending');
    const [open, ...rest] = benchViews(BENCH, COUNTERS);
    if (open === undefined || COUNTERS === null) throw new Error('Expected the o200k_base view');
    expect(rest).toEqual([]);
    expect(html).not.toContain('class="swap');
    expect(html).toContain(`${open.headline.title} <span class="tok">OpenAI tokenizer</span>`);
    if (open.headline.line === null) throw new Error('Expected a headline line');
    expect(html).toContain(open.headline.line);
    for (const text of trio(COUNTERS.o200k.samples.orders)) expect(html).toContain(text);
    expect(html).toContain(open.foot);
    expect(html).toContain('data-counter="o200k"><div class="chart-top">');
  });

  it('announces the heading and line politely when they change', () => {
    expect(html).toMatch(/<div class="step-head" aria-live="polite" aria-atomic="true"><h2 id="h-b6">.*?<\/h2><p class="line">.*?<\/p><\/div>/u);
  });

  it('stacks every version in one cell and hides the others from eyes and screen readers', () => {
    expect(HOME_CSS).toMatch(/\.swap \{ display: inline-grid; \}/u);
    expect(HOME_CSS).toMatch(/\.swap > span \{ grid-area: 1 \/ 1; \}/u);
    expect(HOME_CSS).toMatch(/\.swap > \.swap-off \{ visibility: hidden; \}/u);
    // The trio label rule must not reach the swap spans inside the numbers.
    expect(HOME_CSS).not.toMatch(/\.trio span \{/u);
  });

  it('links to the full benchmark under the chart, with no older accuracy run', () => {
    expect(html).toContain('<p class="acc-home"><a href="/benchmark">See every case, the real files and the method</a></p>');
    expect(html).not.toContain('Terset 1.1 used fewer input tokens');
  });
});
