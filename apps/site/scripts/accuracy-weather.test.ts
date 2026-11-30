import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEATHER_ACCURACY_OUTPUTS, weatherAccuracyText } from './accuracy-weather.ts';
import { WEATHER_RERUN_FORMATS, WeatherAccuracyFileSchema } from '../src/data/weather-accuracy-schema.ts';

/** Each model's scores as [correct, input tokens], in table order. */
function scores(format: typeof WEATHER_RERUN_FORMATS[number]) {
  const file = WeatherAccuracyFileSchema.parse(JSON.parse(weatherAccuracyText(format)));
  return file.models.map((model) => Object.values(model.scores).map(({ correct, inputTokens }) => [correct, inputTokens]));
}

describe('weather rerun accuracy data', () => {
  it.each(WEATHER_RERUN_FORMATS)('keeps the Terset %s site data byte-identical to a rebuild from the published runs', (format) => {
    expect(readFileSync(WEATHER_ACCURACY_OUTPUTS[format], 'utf8')).toBe(weatherAccuracyText(format));
  });

  it('matches the Terset 1.2 weather answer counts, reported input tokens and paired scores', () => {
    const file = WeatherAccuracyFileSchema.parse(JSON.parse(weatherAccuracyText('1.2')));
    expect(file.questions).toBe(200);
    expect(file.dataset).toBe('nws-gridpoint');
    expect(file.tersetFormat).toBe('1.2');
    expect(scores('1.2')).toEqual([
      [[198, 8_364_304], [199, 6_893_104], [200, 8_358_904], [200, 6_439_504]],
      [[198, 6_838_792], [196, 6_251_392], [197, 6_836_792], [199, 5_782_592]],
    ]);
    expect(file.models.map(({ paired }) => paired.map(({ comparisonFormat, total, tersetOnly, otherOnly }) =>
      [comparisonFormat, total, tersetOnly, otherOnly]))).toEqual([
      [['json-compact', 200, 2, 0], ['toon', 200, 1, 0], ['terset-1.1', 200, 0, 0]],
      [['json-compact', 200, 2, 1], ['toon', 200, 4, 1], ['terset-1.1', 200, 3, 1]],
    ]);
    expect(file.models.flatMap(({ paired }) => paired.map(({ pValue }) => Number(pValue.toFixed(3))))).toEqual([0.5, 1, 1, 1, 0.375, 0.625]);
    expect(file.models.flatMap(({ wrongAnswers }) => wrongAnswers)).toMatchObject([
      { model: 'gpt-6.2-sol', questionId: 'q358', text: '2026-11-20T01:00:00+00:00/PT1H', expected: '2026-11-20T02:00:00+00:00/PT1H', hitOutputCap: false },
    ]);
  });

  it('matches the Terset 1.5 weather answer counts and reported input tokens beside the same earlier runs', () => {
    const file = WeatherAccuracyFileSchema.parse(JSON.parse(weatherAccuracyText('1.5')));
    expect(file.tersetFormat).toBe('1.5');
    expect(scores('1.5')).toEqual([
      [[198, 8_364_304], [199, 6_893_104], [200, 8_358_904], [200, 6_419_104]],
      [[198, 6_838_792], [196, 6_251_392], [197, 6_836_792], [199, 5_771_792]],
    ]);
    expect(file.models.map(({ runs }) => runs.weather.runId)).toEqual(['real400-weather15-opus-2026-11-30', 'real400-weather15-sol-2026-11-30']);
    expect(file.models.map(({ runs }) => runs.full.runId)).toEqual(['real400-opus-2026-11-28', 'real400-sol-2026-11-28']);
    expect(file.models.flatMap(({ wrongAnswers }) => wrongAnswers.map(({ model, questionId }) => [model, questionId]))).toEqual([['gpt-6.2-sol', 'q236']]);
  });
});
