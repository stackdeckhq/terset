// The /workload opening reads the offline counts and refuses a claim they do not support.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encode } from '../lib/format.ts';
import type { FormatVersion, JsonRoot } from '../lib/format.ts';
import { REAL } from './real.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from './weather-accuracy.ts';
import { REAL_RUNS_LINE, workloadLead, workloadNowIntro } from './workload-now.ts';

describe('/workload opening', () => {
  it('leads with the default format and its model answers on the weather file', () => {
    expect(workloadLead(REAL, WEATHER_15_ACCURACY)).toEqual([
      `Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files.`,
      'With Terset 1.5, Claude Opus 5.5 answered 200 of 200 weather questions and GPT 6.2 Sol answered 199 of 200.',
      `Terset ${DEFAULT_FORMAT} cuts the earthquake file further; its saved model answers used the earlier 1.1–1.5 text.`,
    ]);
    expect(workloadNowIntro(REAL)).toBe('Each whole file, counted with o200k_base, with no question and no instructions:');
  });

  it('says the earthquake text is the same only because every version encodes it the same', () => {
    const quakes = REAL.files.find(({ path }) => path.includes('earthquake'));
    if (quakes === undefined) throw new Error('No earthquake file');
    const value = JSON.parse(readFileSync(new URL(`../../../../${quakes.path}`, import.meta.url), 'utf8')) as JsonRoot;
    const countedFormats = Object.keys(quakes.tersetByFormat) as FormatVersion[];
    const texts = new Set(countedFormats.map((format) => encode(value, { format })));
    expect(texts.size).toBe(1);
    expect(texts.has(encode(value, { format: '1.5' }))).toBe(true);
  });

  it('refuses the earthquake line when the counts show a different text', () => {
    const real: RealData = structuredClone(REAL);
    const quakes = real.files.find(({ path }) => path.includes('earthquake'));
    if (quakes === undefined) throw new Error('No earthquake file');
    quakes.tersetByFormat['1.1'] += 1;
    expect(() => workloadLead(real, WEATHER_15_ACCURACY)).toThrow(/earthquake/u);
  });

  it('takes the weather scores from the run file', () => {
    const file = structuredClone(WEATHER_15_ACCURACY);
    const [opus] = file.models;
    if (opus === undefined) throw new Error('No models');
    opus.scores.terset.correct = 187;
    expect(workloadLead(REAL, file)[1]).toBe('With Terset 1.5, Claude Opus 5.5 answered 187 of 200 weather questions and GPT 6.2 Sol answered 199 of 200.');
  });

  it('refuses to lead with a weather run in an earlier format', () => {
    expect(() => workloadLead(REAL, WEATHER_12_ACCURACY)).toThrow(/default/u);
  });

  it('gives /benchmark the default format scores and names the earlier runs', () => {
    expect(REAL_RUNS_LINE).toBe(
      'With Terset 1.5, Claude Opus 5.5 answered 200 of 200 weather questions and GPT 6.2 Sol answered 199 of 200. Only Terset was rerun. The compact JSON and TOON weather results come from the earlier 400-question runs. Those earlier runs, with Terset 1.1, covered both files.',
    );
  });

  it('refuses to call Terset the smallest when TOON or compact JSON is as small', () => {
    const toon: RealData = structuredClone(REAL);
    const [first] = toon.files;
    if (first === undefined) throw new Error('No real files');
    first.toon = first.terset;
    expect(() => workloadLead(toon, WEATHER_15_ACCURACY)).toThrow(/smallest/u);
    const json: RealData = structuredClone(REAL);
    const [grid] = json.files.slice(-1);
    if (grid === undefined) throw new Error('No real files');
    grid.json = grid.terset - 1;
    expect(() => workloadLead(json, WEATHER_15_ACCURACY)).toThrow(/smallest/u);
  });

  it('refuses to say both files when there are not two', () => {
    expect(() => workloadLead({ ...REAL, files: REAL.files.slice(0, 1) }, WEATHER_15_ACCURACY)).toThrow(/both/u);
  });
});
