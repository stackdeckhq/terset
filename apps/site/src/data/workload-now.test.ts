// The /workload opening reads the offline counts and refuses a claim they do not support.
import { describe, expect, it } from 'vitest';
import { REAL } from './real.ts';
import type { RealData } from './real-data-schema.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { workloadLead, workloadNowIntro } from './workload-now.ts';

describe('/workload opening', () => {
  it('leads with the default format and says the model runs used earlier formats', () => {
    expect(workloadLead(REAL)).toEqual([
      `Terset ${DEFAULT_FORMAT} is smaller than compact JSON and TOON on both real files.`,
      'These are offline token counts. The runs with model answers below used Terset 1.1 and 1.2.',
    ]);
    expect(workloadNowIntro(REAL)).toBe('Each whole file, counted with o200k_base, with no question and no instructions:');
  });

  it('refuses to call Terset the smallest when TOON or compact JSON is as small', () => {
    const toon: RealData = structuredClone(REAL);
    const [first] = toon.files;
    if (first === undefined) throw new Error('No real files');
    first.toon = first.terset;
    expect(() => workloadLead(toon)).toThrow(/smallest/u);
    const json: RealData = structuredClone(REAL);
    const [grid] = json.files.slice(-1);
    if (grid === undefined) throw new Error('No real files');
    grid.json = grid.terset - 1;
    expect(() => workloadLead(json)).toThrow(/smallest/u);
  });

  it('refuses to say both files when there are not two', () => {
    expect(() => workloadLead({ ...REAL, files: REAL.files.slice(0, 1) })).toThrow(/both/u);
  });
});
