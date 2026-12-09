// /workload shows only numbers from its data, in the default format. Rendered from a changed
// copy of the data, the page shows the new numbers and none of the committed ones.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { formatCount } from '../data/bench.ts';
import type { RealData } from '../data/real-data-schema.ts';
import { REAL } from '../data/real.ts';
import { DEFAULT_FORMAT } from '../data/versions.ts';
import { WORKLOAD_NOW_TITLE, workloadLead } from '../data/workload-now.ts';
import { WorkloadPage } from './Workload.tsx';

const ROUTE = readFileSync(new URL('../routes/workload.tsx', import.meta.url), 'utf8');
const VIEW = ['./Workload.tsx', './WorkloadParts.tsx'].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
const BENCHMARK_ROUTE = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');

function render(real: RealData): string {
  return renderToStaticMarkup(createElement(WorkloadPage, { real }));
}

/** The page's text, without tags, so a number split by markup still reads as one. */
function text(html: string): string {
  return html.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ');
}

/** The data with every token count tripled. Savings stay the same. */
function changed(): RealData {
  const real = structuredClone(REAL);
  for (const file of real.files) {
    file.terset *= 3;
    file.json *= 3;
    file.jsonPretty *= 3;
    file.toon *= 3;
  }
  return real;
}

describe('/workload page', () => {
  it('shows every token count from the data', () => {
    const page = text(render(REAL));
    for (const file of REAL.files) {
      for (const count of [file.terset, file.json, file.toon]) expect(page).toContain(formatCount(count));
    }
  });

  it('follows the data when it changes, and keeps no committed figure', () => {
    const page = text(render(changed()));
    for (const file of REAL.files) {
      expect(page).toContain(formatCount(file.terset * 3));
      expect(page).not.toContain(formatCount(file.terset));
    }
  });

  it('opens with the default format on both files, and names no older format', () => {
    const html = render(REAL);
    expect(html).toContain(WORKLOAD_NOW_TITLE);
    expect(WORKLOAD_NOW_TITLE).toContain(`Terset ${DEFAULT_FORMAT}`);
    for (const line of workloadLead(REAL)) expect(html).toContain(line);
    expect(text(html)).not.toMatch(/Terset 1\.[0-6](?!\d)|Earlier runs/u);
  });

  it('types no number into the page', () => {
    // Every figure is read from data, so no text between tags in the view holds a digit.
    const strings = [...VIEW.matchAll(/>([^<>{}]+)</gu)].map((match) => match[1] ?? '');
    for (const value of strings) expect(value, value).not.toMatch(/\d/u);
    expect(ROUTE).toContain('real={REAL}');
  });

  it('has one h1, real table headers, no fold, and no em or en dash', () => {
    const html = render(REAL);
    expect(html.match(/<h1\b/gu)).toHaveLength(1);
    expect(html).toContain('<th scope="col">');
    expect(html).not.toContain('<details');
    expect(html).not.toMatch(/[–—]/u);
  });

  it('is linked from /benchmark', () => {
    expect(BENCHMARK_ROUTE).toContain('href="/workload"');
  });
});
