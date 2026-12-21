// Final-line discordant pairs are generated from the published runs and must match the last-line audit.
import { describe, expect, it } from 'vitest';
import { auditPublishedRuns } from '../../../bench/src/audit-last-line.ts';
import { AccuracyModelSchema } from '../src/data/accuracy-schema.ts';
import type { AccuracyFile } from '../src/data/accuracy-schema.ts';
import { accuracyText } from './update-accuracy.ts';

describe('final-line paired counts', () => {
  it('stores final-line discordant pairs that match the last-line audit', () => {
    const generated = JSON.parse(accuracyText()) as AccuracyFile;
    const audits = auditPublishedRuns();
    expect(audits).toHaveLength(generated.models.length);
    for (const [index, audit] of audits.entries()) {
      const paired = generated.models[index]?.pairedLastLine;
      expect(paired, audit.label).toMatchObject({ tersetOnlyWins: audit.lastLinePaired.tersetOnly, compactOnlyWins: audit.lastLinePaired.compactOnly });
      expect(paired?.pValue, audit.label).toBeCloseTo(audit.lastLinePaired.pValue, 10);
      expect(generated.models[index]?.paired, audit.label).toMatchObject({ tersetOnlyWins: audit.strictPaired.tersetOnly, compactOnlyWins: audit.strictPaired.compactOnly });
    }
  });

  it('refuses final-line pairs that disagree with the final-line scores', () => {
    const model = (JSON.parse(accuracyText()) as AccuracyFile).models[2];
    const paired = model?.pairedLastLine;
    if (model === undefined || paired === undefined) throw new Error('Missing final-line pairs');
    expect(() => AccuracyModelSchema.parse({ ...model, pairedLastLine: { ...paired, bothRight: paired.bothRight + 1 } })).toThrow(/Final-line paired counts must agree/u);
    expect(() => AccuracyModelSchema.parse({ ...model, pairedLastLine: undefined })).toThrow(/Final-line paired counts must agree/u);
  });
});
