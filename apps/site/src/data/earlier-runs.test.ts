// Results from an earlier format stay on the site, marked as earlier where a reader first meets them.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WorkloadPage } from '../components/Workload.tsx';
import { ACCURACY, ACCURACY_TERSET_FORMAT, accuracyEarlierRunsLine, accuracyHomeLine, accuracyIntro, accuracyMethod, accuracyTag } from './accuracy.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';
import { REAL_400_ACCURACY } from './real-400-accuracy.ts';
import { REAL_ACCURACY } from './real-accuracy.ts';
import { REAL } from './real.ts';
import { STRESS_TERSET_FORMAT } from './stress.ts';
import { DEFAULT_FORMAT, earlierRunsTag } from './versions.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from './weather-accuracy.ts';
import { weatherPointer, weatherPointerLink, weatherTitle } from './workload-weather.ts';
import { formatCount } from './bench.ts';
import { DOC_LINKS } from './docs.ts';
import { DESCRIPTION_MAX, PAGE_SEO } from './seo.ts';
import { REAL_RUNS_LINE, WORKLOAD_NOW_TITLE, workloadLead } from './workload-now.ts';
import { WORKLOAD_TERSET_FORMAT } from './workload.ts';

const README = readFileSync(new URL('../../../../README.md', import.meta.url), 'utf8');
const BENCHMARK_ROUTE = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');

function workloadHtml(): string {
  return renderToStaticMarkup(createElement(WorkloadPage, { file: REAL_ACCURACY, real: REAL, real400: REAL_400_ACCURACY, weather15: WEATHER_15_ACCURACY, weather12: WEATHER_12_ACCURACY }));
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

  it('marks the stress and real-file runs, which used an earlier format', () => {
    for (const format of [STRESS_TERSET_FORMAT, WORKLOAD_TERSET_FORMAT, WEATHER_12_ACCURACY.tersetFormat]) expect(format).not.toBe(DEFAULT_FORMAT);
  });

  it('shows the 244-question accuracy runs as current, untagged, with the earlier runs linked', () => {
    expect(ACCURACY_TERSET_FORMAT).toBe(DEFAULT_FORMAT);
    expect(accuracyTag(ACCURACY)).toBeNull();
    expect(BENCHMARK_ROUTE).toContain('accuracyTag(ACCURACY)');
    expect(ACCURACY.earlierRuns.map((run) => run.tersetFormat)).toEqual(['1.1', '1.1']);
    expect(accuracyMethod(ACCURACY).at(-1)).toBe(accuracyEarlierRunsLine(ACCURACY));
  });
});

describe('earlier results open with the tag', () => {
  const text = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);

  it('in benchmark.md, ## Stress test', () => {
    expect(firstParagraph(text, '## Stress test')).toBe(`${earlierRunsTag(STRESS_TERSET_FORMAT)}.`);
  });

  it('in the README, ### Stress accuracy', () => {
    expect(firstParagraph(README, '### Stress accuracy')).toBe(`${earlierRunsTag(STRESS_TERSET_FORMAT)}.`);
  });

  it('opens the default format accuracy section with its intro, not a tag', () => {
    expect(firstParagraph(text, '## Answer accuracy')).toBe(accuracyIntro(ACCURACY));
    expect(firstParagraph(README, '### Answer accuracy')).toBe(accuracyHomeLine(ACCURACY));
  });

  it('tags every earlier /workload run heading', () => {
    const html = workloadHtml();
    expect(heading(html, 'res-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'file-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-files-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading(html, 'q400-paired-h')).toContain(`${formatCount(REAL_400_ACCURACY.questions)} questions`);
    expect(heading(html, 'weather12-h')).toContain(earlierRunsTag(WEATHER_12_ACCURACY.tersetFormat));
    expect(weatherTitle(WEATHER_12_ACCURACY)).not.toMatch(/Terset 1\.\d/u);
  });

  it('shows the default format weather run as the current result, untagged as earlier', () => {
    const html = workloadHtml();
    expect(WEATHER_15_ACCURACY.tersetFormat).toBe(DEFAULT_FORMAT);
    expect(heading(html, 'weather15-h')).toContain(`Terset ${DEFAULT_FORMAT} on the weather file`);
    expect(heading(html, 'weather15-h')).not.toContain('Earlier runs');
  });

  it('points from the 1.1 weather results to the default format run', () => {
    const html = workloadHtml();
    expect(html).toContain(`${weatherPointer(WEATHER_15_ACCURACY)} <a href="#weather15">${weatherPointerLink(WEATHER_15_ACCURACY)}</a>`);
    expect(html).not.toContain('href="#weather12"');
  });

  it('opens /workload with the default format on both files, then its weather run, before any earlier run', () => {
    const html = workloadHtml();
    expect(heading(html, 'now-h')).toContain(WORKLOAD_NOW_TITLE);
    expect(WORKLOAD_NOW_TITLE).toContain(`Terset ${DEFAULT_FORMAT}`);
    const order = ['now', 'weather15', 'results', 'q400', 'weather12'].map((id) => html.indexOf(`id="${id}"`));
    for (const index of order) expect(index).toBeGreaterThan(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const lead = workloadLead(REAL, WEATHER_15_ACCURACY);
    for (const line of lead) expect(html).toContain(line.replace(/'/gu, '&#x27;'));
    expect(lead[0]).toContain(`Terset ${DEFAULT_FORMAT}`);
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
    expect(about).toBe(`Terset ${DEFAULT_FORMAT} input tokens on two real public files, its model answers on the weather file, and earlier runs.`);
    expect(about).toContain('earlier runs');
    expect(REAL_RUNS_LINE.indexOf(`With Terset ${DEFAULT_FORMAT}, `)).toBe(0);
    expect(REAL_RUNS_LINE).toContain(`Those earlier runs, with Terset ${WORKLOAD_TERSET_FORMAT}, covered both files.`);
    expect(BENCHMARK_ROUTE).toContain('REAL_RUNS_LINE');
    const description = PAGE_SEO['/workload'].description;
    // Descriptions type no number, so the current format is "current Terset" here.
    expect(description).toContain('current Terset accuracy on the weather file');
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(description).toMatch(/earlier runs/u);
  });

  it('gives benchmark.md, and so llms-full.txt, the default format weather scores', () => {
    expect(text).toContain(REAL_RUNS_LINE);
    for (const model of WEATHER_15_ACCURACY.models) {
      expect(REAL_RUNS_LINE).toContain(`${formatCount(model.scores.terset.correct)} of ${formatCount(WEATHER_15_ACCURACY.questions)}`);
    }
  });

  it('answers the README accuracy question with the default format', () => {
    const answer = README.split('\n').find((line) => line.startsWith('**Does it change answer accuracy?**')) ?? '';
    expect(answer).toContain(`Terset ${DEFAULT_FORMAT}`);
    expect(answer).toContain(`In a second test with Terset ${DEFAULT_FORMAT},`);
    expect(answer).not.toContain('earlier runs');
  });
});
