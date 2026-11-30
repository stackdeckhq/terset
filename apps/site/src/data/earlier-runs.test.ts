// Results from an earlier format stay on the site, marked as earlier where a reader first meets them.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WorkloadPage } from '../components/Workload.tsx';
import { ACCURACY_TERSET_FORMAT } from './accuracy.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';
import { REAL_400_ACCURACY } from './real-400-accuracy.ts';
import { REAL_ACCURACY } from './real-accuracy.ts';
import { REAL } from './real.ts';
import { STRESS_TERSET_FORMAT } from './stress.ts';
import { DEFAULT_FORMAT, earlierRunsTag } from './versions.ts';
import { WEATHER_12_ACCURACY } from './weather-12-accuracy.ts';
import { WEATHER_12_POINTER_LINK, WEATHER_12_TERSET_FORMAT, WEATHER_12_TITLE, weather12Pointer } from './workload-weather-12.ts';
import { formatCount } from './bench.ts';
import { DOC_LINKS } from './docs.ts';
import { PAGE_SEO } from './seo.ts';
import { REAL_RUNS_LINE, WORKLOAD_NOW_TITLE, workloadLead } from './workload-now.ts';
import { WORKLOAD_TERSET_FORMAT } from './workload.ts';

const README = readFileSync(new URL('../../../../README.md', import.meta.url), 'utf8');
const BENCHMARK_ROUTE = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');

function workloadHtml(): string {
  return renderToStaticMarkup(createElement(WorkloadPage, { file: REAL_ACCURACY, real: REAL, real400: REAL_400_ACCURACY, weather12: WEATHER_12_ACCURACY }));
}

/** The inner HTML of the h2 with this id. */
function heading(html: string, id: string): string {
  return html.match(new RegExp(`<h2 id="${id}"[^>]*>([\\s\\S]*?)</h2>`, 'u'))?.[1] ?? '';
}

/** The text of every paragraph and list item, without tags or entities. */
function sentences(html: string): readonly string[] {
  return [...html.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gu)].map((match) => (match[2] ?? '').replace(/<[^>]+>/gu, '').replace(/&#x27;/gu, "'").replace(/\s+/gu, ' ').trim());
}

/** The first paragraph after a heading line. */
function firstParagraph(text: string, heading: string): string {
  const start = text.indexOf(`${heading}\n`);
  if (start === -1) throw new Error(`No heading ${heading}`);
  return text.slice(start + heading.length).trimStart().split('\n\n')[0] ?? '';
}

describe('earlier runs tag', () => {
  it('names the earlier format', () => {
    expect(earlierRunsTag('1.1')).toBe('Earlier runs, Terset 1.1');
  });

  it('refuses the default format, which is not earlier', () => {
    expect(() => earlierRunsTag(DEFAULT_FORMAT)).toThrow(/default/u);
  });

  it('marks the accuracy, stress and real-file runs, which used an earlier format', () => {
    for (const format of [ACCURACY_TERSET_FORMAT, STRESS_TERSET_FORMAT, WORKLOAD_TERSET_FORMAT, WEATHER_12_TERSET_FORMAT]) expect(format).not.toBe(DEFAULT_FORMAT);
  });
});

describe('earlier results open with the tag', () => {
  const text = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);

  it.each([
    ['## Answer accuracy', ACCURACY_TERSET_FORMAT],
    ['## Stress test', STRESS_TERSET_FORMAT],
  ] as const)('in benchmark.md, %s', (heading, format) => {
    expect(firstParagraph(text, heading)).toBe(`${earlierRunsTag(format)}.`);
  });

  it.each([
    ['### Answer accuracy', ACCURACY_TERSET_FORMAT],
    ['### Stress accuracy', STRESS_TERSET_FORMAT],
  ] as const)('in the README, %s', (heading, format) => {
    expect(firstParagraph(README, heading)).toBe(`${earlierRunsTag(format)}.`);
  });

  it('tags every earlier /workload run heading', () => {
    const html = workloadHtml();
    expect(heading(html, 'res-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'file-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-files-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-paired-h')).toContain(`${formatCount(REAL_400_ACCURACY.questions)} questions`);
    expect(heading(html, 'weather12-h')).toContain(earlierRunsTag(WEATHER_12_TERSET_FORMAT));
    expect(WEATHER_12_TITLE).not.toMatch(/Terset 1\.\d/u);
  });

  it('points from the 1.1 weather results to the 1.2 run as a later run, not as the newest', () => {
    expect(WEATHER_12_POINTER_LINK).not.toMatch(/Terset \d/u);
    expect(weather12Pointer(WEATHER_12_ACCURACY)).toMatch(/^A later run of the NWS forecast grid with Terset 1\.2 used /u);
  });

  it('opens /workload with the default format on both files, before any earlier run', () => {
    const html = workloadHtml();
    expect(heading(html, 'now-h')).toContain(WORKLOAD_NOW_TITLE);
    expect(WORKLOAD_NOW_TITLE).toContain(`Terset ${DEFAULT_FORMAT}`);
    const order = ['now', 'results', 'q400', 'weather12'].map((id) => html.indexOf(`id="${id}"`));
    for (const index of order) expect(index).toBeGreaterThan(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const line of workloadLead(REAL)) expect(html).toContain(line.replace(/'/gu, '&#x27;'));
    expect(workloadLead(REAL)[0]).toContain(`Terset ${DEFAULT_FORMAT}`);
    expect(html).toContain('>Benchmark, real files<');
  });

  it('names the format in every /workload sentence about what Terset used', () => {
    const loose = sentences(workloadHtml()).filter((line) => /\bTerset used\b|used the fewest/u.test(line) && !/Terset \d\.\d/u.test(line));
    expect(loose).toEqual([]);
  });

  it('states the 40-question count in the earlier run headings', () => {
    const html = workloadHtml();
    for (const id of ['file-h', 'wrong-h']) expect(heading(html, id)).toContain(`${formatCount(REAL_ACCURACY.questions)} questions`);
  });

  it('summarises /workload with the default format first, and the runs as earlier', () => {
    const about = DOC_LINKS.find((link) => link.href === '/workload')?.about ?? '';
    expect(about).toContain(`Terset ${DEFAULT_FORMAT}`);
    expect(about).toContain('earlier runs');
    expect(REAL_RUNS_LINE).toContain(`earlier runs with Terset ${WORKLOAD_TERSET_FORMAT} and ${WEATHER_12_TERSET_FORMAT}`);
    expect(BENCHMARK_ROUTE).toContain('REAL_RUNS_LINE');
    expect(PAGE_SEO['/workload'].description).toMatch(/earlier runs/u);
  });

  it('answers the README accuracy question with the default format first', () => {
    const answer = README.split('\n').find((line) => line.startsWith('**Does it change answer accuracy?**')) ?? '';
    expect(answer).toContain(`Terset ${DEFAULT_FORMAT}`);
    expect(answer).toContain(`In earlier runs with Terset ${ACCURACY_TERSET_FORMAT},`);
    expect(answer.indexOf(`Terset ${DEFAULT_FORMAT}`)).toBeLessThan(answer.indexOf(`Terset ${ACCURACY_TERSET_FORMAT}`));
  });
});
