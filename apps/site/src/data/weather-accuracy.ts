import raw12 from './weather-12-accuracy-results.json' with { type: 'json' };
import raw15 from './weather-15-accuracy-results.json' with { type: 'json' };
import type { WeatherAccuracyFile } from './weather-accuracy-schema.ts';

export type { WeatherAccuracyFile };

/** The generator and data-check.ts validate the files without loading zod in the browser. */
export const WEATHER_12_ACCURACY = raw12 as WeatherAccuracyFile;
export const WEATHER_15_ACCURACY = raw15 as WeatherAccuracyFile;
