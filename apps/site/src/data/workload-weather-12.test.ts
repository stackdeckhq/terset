import { describe, expect, it } from 'vitest';
import { REAL } from './real.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { WEATHER_12_ACCURACY } from './weather-12-accuracy.ts';
import {
  WEATHER_12_POINTER_LINK,
  WEATHER_12_TITLE,
  WEATHER_12_WRONG_HEAD,
  weather12CloseLine,
  weather12Intro,
  weather12OfflineNote,
  weather12Links,
  weather12PairedRows,
  weather12Pointer,
  weather12ResultLines,
  weather12ScoreRows,
  weather12WrongAnswers,
  weather12WrongRows,
  weather12WrongSummary,
} from './workload-weather-12.ts';

describe('weather 1.2 workload text', () => {
  it('identifies the new run and the earlier runs, and states what the results show', () => {
    const intro = weather12Intro(WEATHER_12_ACCURACY).join(' ');
    expect(intro).toContain('same 200 weather questions');
    expect(intro).toContain('Terset 1.2');
    expect(intro).toContain('Terset 1.1');
    expect(weather12ResultLines(WEATHER_12_ACCURACY)).toEqual([
      'Claude Opus 5.5 got 200 of 200 right with Terset 1.2 and used 23.0% fewer input tokens than compact JSON.',
      'GPT 6.2 Sol got 199 of 200 right with Terset 1.2 and used 15.4% fewer input tokens than compact JSON.',
      'None of the paired tests found a statistically significant accuracy difference.',
    ]);
  });

  it('shows four versions or formats for each model and six paired results', () => {
    const scores = weather12ScoreRows(WEATHER_12_ACCURACY);
    expect(scores).toHaveLength(8);
    expect(scores[0]).toEqual(['Claude Opus 5.5', 'Compact JSON', '198 of 200', '8,364,304']);
    expect(scores[3]).toEqual(['Claude Opus 5.5', 'Terset 1.2', '200 of 200', '6,439,504']);
    expect(scores.at(-1)).toEqual(['GPT 6.2 Sol', 'Terset 1.2', '199 of 200', '5,782,592']);
    const paired = weather12PairedRows(WEATHER_12_ACCURACY);
    expect(paired).toHaveLength(6);
    // Gap, interval and p read the same as the 400-question paired table: signed gap, true minus sign.
    expect(paired[1]).toEqual(['Claude Opus 5.5', 'TOON', '1', '0', '6.6% fewer', '+0.5', '−2.2 to 3.1', '1']);
    expect(paired[2]?.slice(5)).toEqual(['0', '−2.2 to 2.2', '1']);
    expect(paired.at(-1)).toEqual(['GPT 6.2 Sol', 'Terset 1.1', '3', '1', '15.4% fewer', '+1', '−2.9 to 4.8', '0.625']);
  });

  it('lists the miss and links to both versions of each model run', () => {
    expect(weather12WrongAnswers(WEATHER_12_ACCURACY)).toMatchObject([{ questionId: 'q358', model: 'GPT 6.2 Sol' }]);
    const links = weather12Links(WEATHER_12_ACCURACY);
    expect(links).toHaveLength(8);
    expect(links[0]?.label).toContain('Terset 1.1');
    expect(links[0]?.href).toContain('real400-opus-2026-11-28.json');
    expect(links.at(-1)?.label).toContain('Terset 1.2');
    expect(links.at(-1)?.href).toContain('real400-weather12-sol-2026-11-28.md');
  });

  it('counts the wrong Terset 1.2 answers over both models', () => {
    expect(weather12WrongSummary(WEATHER_12_ACCURACY)).toBe('1 wrong of 400 Terset 1.2 answers, on GPT 6.2 Sol.');
    const none = structuredClone(WEATHER_12_ACCURACY);
    for (const model of none.models) model.wrongAnswers = [];
    expect(weather12WrongSummary(none)).toBe('0 wrong of 400 Terset 1.2 answers.');
    expect(weather12WrongRows(WEATHER_12_ACCURACY)).toEqual([[
      'GPT 6.2 Sol',
      'q358: What is the exact validTime of entry 56 in properties.relativeHumidity.values, counting from 1 in the given order?',
      '2026-11-20T02:00:00+00:00/PT1H',
      '2026-11-20T01:00:00+00:00/PT1H',
    ]]);
    expect(WEATHER_12_WRONG_HEAD).toHaveLength(4);
  });

  it('points the format 1.1 weather result to the 1.2 run as a later run, and refuses when 1.2 is not smaller than TOON', () => {
    expect(weather12Pointer(WEATHER_12_ACCURACY)).toBe(
      'A later run of the NWS forecast grid with Terset 1.2 used 6.6% fewer input tokens than TOON on Claude Opus 5.5 and 7.5% fewer on GPT 6.2 Sol.',
    );
    expect(WEATHER_12_POINTER_LINK).toBe('See the closest run with model answers below.');
    const larger = structuredClone(WEATHER_12_ACCURACY);
    const toon = larger.models[1]?.paired.find(({ comparisonFormat }) => comparisonFormat === 'toon');
    if (toon === undefined) throw new Error('No TOON comparison');
    toon.inputTokensFewerPct = -0.4;
    expect(() => weather12Pointer(larger)).toThrow(/TOON/u);
  });
});

describe('weather 1.2 run against the default format', () => {
  /** The committed counts with the weather file's Terset 1.2 count changed. */
  function withWeather12(count: number): RealData {
    const real = structuredClone(REAL);
    const grid = real.files.find((file) => file.path.includes(WEATHER_12_ACCURACY.dataset));
    if (grid === undefined) throw new Error('No weather file');
    grid.tersetByFormat['1.2'] = count;
    return real;
  }

  it('calls the 1.2 run the closest one with model answers, not the newest format', () => {
    expect(WEATHER_12_TITLE).toBe('The closest run with model answers');
    expect(`${WEATHER_12_TITLE} ${WEATHER_12_POINTER_LINK}`).not.toMatch(/newest|latest|current/iu);
  });

  it('says from the offline counts how close the default text is to the 1.2 text', () => {
    expect(weather12CloseLine(WEATHER_12_ACCURACY, REAL)).toBe(
      `This is the closest run with model answers to Terset ${DEFAULT_FORMAT}. Offline, the Terset ${DEFAULT_FORMAT} text of the weather file is 54 tokens smaller than the Terset 1.2 text.`,
    );
    expect(weather12OfflineNote(WEATHER_12_ACCURACY, REAL)).toBe(
      `Terset ${DEFAULT_FORMAT} has no model run. Offline, with o200k_base, the file alone is 28,743 tokens in Terset ${DEFAULT_FORMAT} and 28,797 in Terset 1.2.`,
    );
  });

  it('refuses to call the 1.2 run close when the default text is not smaller, or is far smaller', () => {
    const grid = REAL.files.find((file) => file.path.includes(WEATHER_12_ACCURACY.dataset));
    if (grid === undefined) throw new Error('No weather file');
    expect(() => weather12CloseLine(WEATHER_12_ACCURACY, withWeather12(grid.terset))).toThrow(/smaller/u);
    expect(() => weather12CloseLine(WEATHER_12_ACCURACY, withWeather12(grid.terset * 2))).toThrow(/close/u);
  });
});
