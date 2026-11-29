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
import { WORKLOAD_TERSET_FORMAT, workloadHeadline } from './workload.ts';

const README = readFileSync(new URL('../../../../README.md', import.meta.url), 'utf8');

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

  it('opens the /workload lead with the tag', () => {
    expect(workloadHeadline(REAL_ACCURACY)[0]).toBe(`${earlierRunsTag(WORKLOAD_TERSET_FORMAT)}.`);
    expect(workloadHeadline(REAL_ACCURACY).slice(1).join(' ')).not.toContain(`Terset ${WORKLOAD_TERSET_FORMAT}`);
  });

  it('tags every /workload section heading and the page kicker as earlier runs', () => {
    const html = renderToStaticMarkup(createElement(WorkloadPage, { file: REAL_ACCURACY, real: REAL, real400: REAL_400_ACCURACY, weather12: WEATHER_12_ACCURACY }));
    const heading = (id: string): string => html.match(new RegExp(`<h2 id="${id}"[^>]*>([\\s\\S]*?)</h2>`, 'u'))?.[1] ?? '';
    expect(heading('res-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading('q400-h')).toContain(earlierRunsTag(WORKLOAD_TERSET_FORMAT));
    expect(heading('weather12-h')).toContain(earlierRunsTag(WEATHER_12_TERSET_FORMAT));
    expect(WEATHER_12_TITLE).not.toMatch(/Terset 1\.\d/u);
    expect(html).toContain('Benchmark, real files, earlier runs');
  });

  it('points from the 1.1 weather results to the 1.2 run as a rerun, not as the newest', () => {
    expect(WEATHER_12_POINTER_LINK).toBe(`See the Terset ${WEATHER_12_TERSET_FORMAT} rerun below.`);
    expect(weather12Pointer(WEATHER_12_ACCURACY)).toMatch(/^These runs used Terset 1\.1\. A rerun of the NWS forecast grid with Terset 1\.2 used /u);
  });

  it('answers the README accuracy question with the default format first', () => {
    const answer = README.split('\n').find((line) => line.startsWith('**Does it change answer accuracy?**')) ?? '';
    expect(answer).toContain(`Terset ${DEFAULT_FORMAT}`);
    expect(answer).toContain(`In earlier runs with Terset ${ACCURACY_TERSET_FORMAT},`);
    expect(answer.indexOf(`Terset ${DEFAULT_FORMAT}`)).toBeLessThan(answer.indexOf(`Terset ${ACCURACY_TERSET_FORMAT}`));
  });
});
