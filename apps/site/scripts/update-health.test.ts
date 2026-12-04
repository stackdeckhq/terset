// The synthetic health time-series counts: the frozen file matches its README
// hash, every Terset output decodes back cleanly, and the committed file equals a fresh run.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HealthDataSchema } from '../src/data/health-data-schema.ts';
import { HEALTH_DATASETS_PATH, HEALTH_DIR, HEALTH_OUTPUT, buildHealth, healthText } from './update-health.ts';

const README = new URL('README.md', HEALTH_DIR);

describe('health time-series token counts', () => {
  it('keeps the frozen datasets.json equal to the hash in the README record', () => {
    const sha = createHash('sha256').update(readFileSync(HEALTH_DATASETS_PATH)).digest('hex');
    expect(readFileSync(README, 'utf8')).toContain(`| \`datasets.json\` | ${String(readFileSync(HEALTH_DATASETS_PATH).length)} | ${sha} |`);
    expect(buildHealth().datasetsSha256).toBe(sha);
  });

  it('fails when a Terset output does not decode back to its input', () => {
    expect(() => buildHealth(() => ({ changed: true }))).toThrow('Terset round trip failed on health-daily-30d');
  });

  it('keeps the committed health-data.json equal to a fresh run', () => {
    const fresh = buildHealth();
    expect(readFileSync(HEALTH_OUTPUT, 'utf8')).toBe(healthText(fresh));
    expect(HealthDataSchema.parse(JSON.parse(readFileSync(HEALTH_OUTPUT, 'utf8')))).toEqual(fresh);
  });
});
