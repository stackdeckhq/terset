import { describe, expect, it } from 'vitest';
import { DEFAULT_FORMAT, earlierRunsTag } from './versions.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from './weather-accuracy.ts';
import {
  WEATHER_WRONG_HEAD,
  weatherIntro,
  weatherLinks,
  weatherPairedHead,
  weatherPairedRows,
  weatherPairedTitle,
  weatherPointer,
  weatherPointerLink,
  weatherResultLines,
  weatherScoreRows,
  weatherTag,
  weatherTitle,
  weatherWrongAnswers,
  weatherWrongRows,
  weatherWrongSummary,
  weatherWrongTitle,
} from './workload-weather.ts';

describe('weather rerun workload text', () => {
  it('names the rerun format and the earlier runs the other formats come from', () => {
    for (const file of [WEATHER_12_ACCURACY, WEATHER_15_ACCURACY]) {
      const intro = weatherIntro(file).join(' ');
      expect(intro).toContain(`same 200 weather questions again with Terset ${file.tersetFormat}.`);
      expect(intro).toContain('The compact JSON, TOON and Terset 1.1 results come from the earlier 400-question runs');
    }
  });

  it('states each model result with the rerun format, against compact JSON from the earlier run', () => {
    expect(weatherResultLines(WEATHER_15_ACCURACY)).toEqual([
      'Claude Opus 5.5 got 200 of 200 right with Terset 1.5 and used 23.3% fewer input tokens than compact JSON did in the earlier run.',
      'GPT 6.2 Sol got 199 of 200 right with Terset 1.5 and used 15.6% fewer input tokens than compact JSON did in the earlier run.',
      'None of the paired tests found a statistically significant accuracy difference.',
    ]);
    expect(weatherResultLines(WEATHER_12_ACCURACY)).toEqual([
      'Claude Opus 5.5 got 200 of 200 right with Terset 1.2 and used 23.0% fewer input tokens than compact JSON did in the earlier run.',
      'GPT 6.2 Sol got 199 of 200 right with Terset 1.2 and used 15.4% fewer input tokens than compact JSON did in the earlier run.',
      'None of the paired tests found a statistically significant accuracy difference.',
    ]);
  });

  it('titles and tags the default format run as model answers, and an earlier one as earlier', () => {
    expect(WEATHER_15_ACCURACY.tersetFormat).toBe(DEFAULT_FORMAT);
    expect(weatherTitle(WEATHER_15_ACCURACY)).toBe('Terset 1.5 on the weather file');
    expect(weatherTag(WEATHER_15_ACCURACY)).toBe('Model answers');
    // The earlier run's tag names its format, so its title does not repeat it.
    expect(weatherTitle(WEATHER_12_ACCURACY)).toBe('The weather file, run again');
    expect(weatherTag(WEATHER_12_ACCURACY)).toBe(earlierRunsTag('1.2'));
    expect(weatherPairedTitle(WEATHER_15_ACCURACY)).toBe('Terset 1.5 against each format');
    expect(weatherWrongTitle(WEATHER_15_ACCURACY)).toBe('Terset 1.5: wrong answers and run files');
    expect(weatherPairedHead(WEATHER_15_ACCURACY).slice(1, 5)).toEqual(['Terset 1.5 against', 'Only 1.5 right', 'Only the other right', '1.5 input tokens']);
  });

  it('shows four versions or formats for each model and six paired results', () => {
    const scores = weatherScoreRows(WEATHER_15_ACCURACY);
    expect(scores).toHaveLength(8);
    expect(scores[0]).toEqual(['Claude Opus 5.5', 'Compact JSON', '198 of 200', '8,364,304']);
    expect(scores[3]).toEqual(['Claude Opus 5.5', 'Terset 1.5', '200 of 200', '6,419,104']);
    expect(scores.at(-1)).toEqual(['GPT 6.2 Sol', 'Terset 1.5', '199 of 200', '5,771,792']);
    expect(weatherScoreRows(WEATHER_12_ACCURACY)[3]).toEqual(['Claude Opus 5.5', 'Terset 1.2', '200 of 200', '6,439,504']);
    const paired = weatherPairedRows(WEATHER_12_ACCURACY);
    expect(paired).toHaveLength(6);
    // Gap, interval and p read the same as the 400-question paired table: signed gap, true minus sign.
    expect(paired[1]).toEqual(['Claude Opus 5.5', 'TOON', '1', '0', '6.6% fewer', '+0.5', '−2.2 to 3.1', '1']);
    expect(paired[2]?.slice(5)).toEqual(['0', '−2.2 to 2.2', '1']);
    expect(paired.at(-1)).toEqual(['GPT 6.2 Sol', 'Terset 1.1', '3', '1', '15.4% fewer', '+1', '−2.9 to 4.8', '0.625']);
    expect(weatherPairedRows(WEATHER_15_ACCURACY).at(-1)).toEqual(['GPT 6.2 Sol', 'Terset 1.1', '2', '0', '15.6% fewer', '+1', '−2.1 to 4.0', '0.5']);
  });

  it('lists the miss and links to both runs of each model', () => {
    expect(weatherWrongAnswers(WEATHER_15_ACCURACY)).toMatchObject([{ questionId: 'q236', model: 'GPT 6.2 Sol' }]);
    expect(weatherWrongAnswers(WEATHER_12_ACCURACY)).toMatchObject([{ questionId: 'q358', model: 'GPT 6.2 Sol' }]);
    const links = weatherLinks(WEATHER_15_ACCURACY);
    expect(links).toHaveLength(8);
    expect(links[0]?.label).toBe('Claude Opus 5.5, Terset 1.1 answers');
    expect(links[0]?.href).toContain('real400-opus-2026-11-28.json');
    expect(links.at(-1)?.label).toBe('GPT 6.2 Sol, Terset 1.5 report');
    expect(links.at(-1)?.href).toContain('real400-weather15-sol-2026-11-30.md');
    expect(weatherLinks(WEATHER_12_ACCURACY).at(-1)?.href).toContain('real400-weather12-sol-2026-11-28.md');
  });

  it('counts the wrong answers over both models', () => {
    expect(weatherWrongSummary(WEATHER_15_ACCURACY)).toBe('1 wrong of 400 Terset 1.5 answers, on GPT 6.2 Sol.');
    expect(weatherWrongSummary(WEATHER_12_ACCURACY)).toBe('1 wrong of 400 Terset 1.2 answers, on GPT 6.2 Sol.');
    const none = structuredClone(WEATHER_15_ACCURACY);
    for (const model of none.models) model.wrongAnswers = [];
    expect(weatherWrongSummary(none)).toBe('0 wrong of 400 Terset 1.5 answers.');
    expect(weatherWrongRows(WEATHER_15_ACCURACY)).toEqual([[
      'GPT 6.2 Sol',
      'q236: How many entries in properties.apparentTemperature.values have a numeric value greater than 7.5?',
      '116',
      '114',
    ]]);
    expect(WEATHER_WRONG_HEAD).toHaveLength(4);
  });

  it('points the format 1.1 weather result to a later run, and refuses when it is not smaller than TOON', () => {
    expect(weatherPointer(WEATHER_15_ACCURACY)).toBe(
      'A later run of the NWS forecast grid with Terset 1.5 used 6.9% fewer input tokens than TOON on Claude Opus 5.5 and 7.7% fewer on GPT 6.2 Sol.',
    );
    expect(weatherPointerLink(WEATHER_15_ACCURACY)).toBe('See the Terset 1.5 weather run.');
    const larger = structuredClone(WEATHER_15_ACCURACY);
    const toon = larger.models[1]?.paired.find(({ comparisonFormat }) => comparisonFormat === 'toon');
    if (toon === undefined) throw new Error('No TOON comparison');
    toon.inputTokensFewerPct = -0.4;
    expect(() => weatherPointer(larger)).toThrow(/TOON/u);
  });

  it('never says a format has no model run, or calls a run the closest', () => {
    for (const file of [WEATHER_12_ACCURACY, WEATHER_15_ACCURACY]) {
      const all = [
        weatherTitle(file), weatherTag(file), ...weatherIntro(file), ...weatherResultLines(file),
        weatherPointer(file), weatherPointerLink(file), weatherWrongSummary(file),
      ].join(' ');
      expect(all).not.toMatch(/no model run|closest/iu);
    }
  });
});
