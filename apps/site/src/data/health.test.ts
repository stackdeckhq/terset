import { describe, expect, it } from 'vitest';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { HEALTH, HEALTH_ACCURACY_NOTE, healthIntro, healthTableRows, healthTotalsRow } from './health.ts';
import { HEALTH_ACCURACY, healthAccuracyLines } from './health-accuracy.ts';
import { BENCH, CLAUDE } from './numbers.ts';

describe('health benchmark section', () => {
  it('renders all six payloads and a totals row', () => {
    expect(healthTableRows(HEALTH)).toHaveLength(6);
    expect(healthTotalsRow(HEALTH)[0]).toBe('Total');
    expect(healthIntro(HEALTH)).toContain('Terset 1.7');
    expect(healthAccuracyLines(HEALTH_ACCURACY).join(' ')).not.toContain('no it missed');
    expect(healthAccuracyLines(HEALTH_ACCURACY).join(' ')).toContain('and Terset on none.');
  });

  it('appears in benchmark.md after Real data with the offline-only note', () => {
    const text = benchmarkMarkdown(BENCH, CLAUDE);
    expect(text).toContain(`## Health time series, ${HEALTH.tokenizer}`);
    expect(text).toContain(HEALTH_ACCURACY_NOTE);
    expect(text).toContain('### Write profile limits');
    expect(text).not.toContain('### Limits');
    expect(text.indexOf('## Real data')).toBeLessThan(text.indexOf('## Health time series'));
  });
});
