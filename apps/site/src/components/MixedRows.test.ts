// The mixed-rows section of /benchmark shows only numbers from its data. Rendered from a
// changed copy, it shows the new numbers and none of the committed ones.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { formatCount } from '../data/bench.ts';
import { MIXED_ROWS_ACCURACY } from '../data/mixed-rows-accuracy.ts';
import type { MixedRowsAccuracyFile } from '../data/mixed-rows-accuracy.ts';
import { MIXED_ROWS_TITLE, mixedRowsLinks, mixedRowsResultLines, mixedRowsScoreRows } from '../data/mixed-rows.ts';
import { MIXED_ROWS_ANCHOR, MixedRowsSection } from './MixedRows.tsx';

const ROUTE = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');
const VIEW = readFileSync(new URL('./MixedRows.tsx', import.meta.url), 'utf8');

function render(file: MixedRowsAccuracyFile): string {
  return renderToStaticMarkup(createElement(MixedRowsSection, { file }));
}

/** The text without tags or entities, so a number split by markup still reads as one. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/gu, ' ')
    .replace(/&quot;/gu, '"')
    .replace(/&#x27;/gu, "'")
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&amp;/gu, '&')
    .replace(/\s+/gu, ' ');
}

/** Every token count tripled and the output limit doubled. Scores, costs and changes stay the same. */
function changed(): MixedRowsAccuracyFile {
  const file = structuredClone(MIXED_ROWS_ACCURACY);
  for (const model of file.models) for (const score of Object.values(model.scores)) score.inputTokens *= 3;
  (file as { perCallMaxOutputTokens: number }).perCallMaxOutputTokens *= 2;
  return file;
}

describe('/benchmark mixed-rows section', () => {
  it('shows every result line and table cell from the data', () => {
    const page = text(render(MIXED_ROWS_ACCURACY));
    expect(page).toContain(MIXED_ROWS_TITLE);
    for (const line of mixedRowsResultLines(MIXED_ROWS_ACCURACY)) expect(page).toContain(line);
    for (const row of mixedRowsScoreRows(MIXED_ROWS_ACCURACY)) expect(page).toContain(row.slice(1).join(' '));
    expect(page).toContain(formatCount(MIXED_ROWS_ACCURACY.perCallMaxOutputTokens));
  });

  it('links every run file', () => {
    const html = render(MIXED_ROWS_ACCURACY);
    for (const link of mixedRowsLinks(MIXED_ROWS_ACCURACY)) expect(html).toContain(`href="${link.href}"`);
  });

  it('follows the data when it changes, and keeps no committed figure', () => {
    const file = changed();
    const page = text(render(file));
    for (const model of MIXED_ROWS_ACCURACY.models) {
      for (const score of Object.values(model.scores)) {
        expect(page).toContain(formatCount(score.inputTokens * 3));
        expect(page).not.toContain(formatCount(score.inputTokens));
      }
    }
    expect(page).toContain(formatCount(file.perCallMaxOutputTokens));
    expect(page).not.toContain(formatCount(MIXED_ROWS_ACCURACY.perCallMaxOutputTokens));
  });

  it('types no number into the view', () => {
    const strings = [...VIEW.matchAll(/>([^<>{}]+)</gu)].map((match) => match[1] ?? '');
    for (const value of strings) expect(value, value).not.toMatch(/\d/u);
  });

  it('has real table headers and captions, and no em dash', () => {
    const html = render(MIXED_ROWS_ACCURACY);
    expect(html).not.toContain('<h1');
    expect(html.match(/<table\b/gu)?.length).toBe(html.match(/<caption\b/gu)?.length);
    expect(html).toContain('<th scope="col">');
    expect(html).toContain('<th scope="row"');
    expect(html).toContain('<th scope="rowgroup"');
    expect(html).not.toContain(String.fromCodePoint(0x2014));
  });

  it('sits on /benchmark between the stress test and the real data', () => {
    expect(ROUTE).toContain('<MixedRowsSection file={MIXED_ROWS_ACCURACY} />');
    const stress = ROUTE.indexOf('id="stress"');
    const mixed = ROUTE.indexOf('<MixedRowsSection');
    expect(stress).toBeGreaterThan(-1);
    expect(mixed).toBeGreaterThan(stress);
    expect(mixed).toBeLessThan(ROUTE.indexOf('id="real-data"'));
    expect(render(MIXED_ROWS_ACCURACY)).toContain(`id="${MIXED_ROWS_ANCHOR}"`);
  });
});
