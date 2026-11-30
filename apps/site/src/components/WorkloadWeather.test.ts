// The weather rerun sections of /workload show only numbers from their data. Rendered from a
// changed copy, they show the new numbers and none of the committed ones.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { formatCount } from '../data/bench.ts';
import { REAL_400_ACCURACY } from '../data/real-400-accuracy.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from '../data/weather-accuracy.ts';
import type { WeatherAccuracyFile } from '../data/weather-accuracy.ts';
import { weatherLinks, weatherPairedRows, weatherPointer, weatherTag, weatherTitle } from '../data/workload-weather.ts';
import { Real400Sections } from './Workload400.tsx';
import { WeatherSections, weatherAnchor } from './WorkloadWeather.tsx';

const VIEW = readFileSync(new URL('./WorkloadWeather.tsx', import.meta.url), 'utf8');
const ROUTE = readFileSync(new URL('../routes/workload.tsx', import.meta.url), 'utf8');
const FILES = [WEATHER_12_ACCURACY, WEATHER_15_ACCURACY] as const;

function render(file: WeatherAccuracyFile): string {
  return renderToStaticMarkup(createElement(WeatherSections, { file }));
}

/** The text without tags or entities, so a number or a quote split by markup still reads as one. */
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

/** Every token count tripled and the output limit doubled. Savings, scores and gaps stay the same. */
function changed(source: WeatherAccuracyFile): WeatherAccuracyFile {
  const file = structuredClone(source);
  for (const model of file.models) for (const score of Object.values(model.scores)) score.inputTokens *= 3;
  (file as { perCallMaxOutputTokens: number }).perCallMaxOutputTokens *= 2;
  return file;
}

describe.each(FILES)('/workload weather sections, Terset $tersetFormat', (source) => {
  it('shows the title, tag, every score, token count and paired figure from the data', () => {
    const page = text(render(source));
    expect(page).toContain(`${weatherTitle(source)} ${weatherTag(source)}`);
    for (const model of source.models) {
      for (const score of Object.values(model.scores)) {
        expect(page).toContain(formatCount(score.inputTokens));
        expect(page).toContain(`${formatCount(score.correct)} of ${formatCount(source.questions)}`);
      }
    }
    for (const row of weatherPairedRows(source)) expect(page).toContain(row.slice(1).join(' '));
    expect(page).toContain(formatCount(source.perCallMaxOutputTokens));
    expect(page).toContain('None of the paired tests found a statistically significant accuracy difference.');
    expect(page).not.toMatch(/no model run|closest/iu);
  });

  it('lists every wrong answer and links every run file', () => {
    const html = render(source);
    const page = text(html);
    for (const model of source.models) {
      for (const answer of model.wrongAnswers) {
        expect(page).toContain(`${answer.questionId}: ${answer.prompt}`);
        expect(page).toContain(answer.expected);
        expect(page).toContain(answer.text);
      }
    }
    for (const link of weatherLinks(source)) expect(html).toContain(`href="${link.href}"`);
  });

  it('follows the data when it changes, and keeps no committed figure', () => {
    const file = changed(source);
    const page = text(render(file));
    for (const model of source.models) {
      for (const score of Object.values(model.scores)) {
        expect(page).toContain(formatCount(score.inputTokens * 3));
        expect(page).not.toContain(formatCount(score.inputTokens));
      }
    }
    expect(page).toContain(formatCount(file.perCallMaxOutputTokens));
    expect(page).not.toContain(formatCount(source.perCallMaxOutputTokens));
  });

  it('names its sections after the format, so both runs fit on one page', () => {
    const html = render(source);
    const anchor = weatherAnchor(source);
    for (const id of [anchor, `${anchor}-paired`, `${anchor}-wrong`]) expect(html).toContain(`id="${id}"`);
  });

  it('has real table headers and captions, and no em dash', () => {
    const html = render(source);
    expect(html).not.toContain('<h1');
    expect(html.match(/<table\b/gu)?.length).toBe(html.match(/<caption\b/gu)?.length);
    expect(html).toContain('<th scope="col">');
    expect(html).toContain('<th scope="row"');
    expect(html).toContain('<th scope="rowgroup"');
    expect(html).not.toContain('—');
    expect(text(html)).not.toContain(`Terset ${source.tersetFormat === '1.5' ? '1.2' : '1.5'}`);
  });
});

describe('/workload weather sections', () => {
  it('gives each rerun its own anchor', () => {
    expect(weatherAnchor(WEATHER_12_ACCURACY)).toBe('weather12');
    expect(weatherAnchor(WEATHER_15_ACCURACY)).toBe('weather15');
  });

  it('types no number into the view', () => {
    const strings = [...VIEW.matchAll(/>([^<>{}]+)</gu)].map((match) => match[1] ?? '');
    for (const value of strings) expect(value, value).not.toMatch(/\d/u);
    expect(VIEW).not.toMatch(/'1\.[0-9]'/u);
  });

  it('gets both reruns from the route, the default format first', () => {
    expect(ROUTE).toContain('weather15={WEATHER_15_ACCURACY} weather12={WEATHER_12_ACCURACY}');
  });

  it('points from the format 1.1 weather results to the rerun it is given', () => {
    const html = renderToStaticMarkup(createElement(Real400Sections, { file: REAL_400_ACCURACY, weather: WEATHER_15_ACCURACY }));
    expect(text(html)).toContain(weatherPointer(WEATHER_15_ACCURACY));
    expect(html.match(/href="#weather15"/gu)?.length).toBeGreaterThanOrEqual(1);
  });
});
