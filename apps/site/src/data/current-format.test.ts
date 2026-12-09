// Live pages show the default format only. Results from older formats stay in bench/published/,
// and a results file turns back on by itself once it is rerun with the default format.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCURACY } from './accuracy.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE, CLAUDE, CLAUDE_FILE } from './numbers.ts';
import { ARCHIVE_NOTE, DEFAULT_FORMAT, PUBLISHED_RUNS_URL, earlierRunsTag, isCurrentFormat } from './versions.ts';
import { DESCRIPTION_MAX, PAGE_SEO } from './seo.ts';

const README = readFileSync(new URL('../../../../README.md', import.meta.url), 'utf8');

describe('isCurrentFormat', () => {
  it('holds for the default format only', () => {
    expect(isCurrentFormat(DEFAULT_FORMAT)).toBe(true);
    for (const version of ['1.0', '1.5', '1.6', '']) expect(isCurrentFormat(version)).toBe(false);
  });
});

describe('earlier runs tag', () => {
  it('names the earlier format, for the archive scripts', () => {
    expect(earlierRunsTag('1.1')).toBe('Earlier runs, Terset 1.1');
  });

  it('refuses the default format, which is not earlier', () => {
    expect(() => earlierRunsTag(DEFAULT_FORMAT)).toThrow(/default/u);
  });
});

describe('older results stay off the pages', () => {
  it('keeps Claude counts from an older format off every page', () => {
    if (CLAUDE_FILE.status === 'ready' && !isCurrentFormat(CLAUDE_FILE.tersetFormat ?? '')) expect(CLAUDE.status).toBe('pending');
    else expect(CLAUDE).toBe(CLAUDE_FILE);
  });

  it('shows answer accuracy in benchmark.md only when its run uses the default format', () => {
    const shown = benchmarkMarkdown(BENCH_FILE, { status: 'pending' }, { ...ACCURACY, tersetFormat: DEFAULT_FORMAT });
    expect(shown).toContain('## Answer accuracy');
    const older = benchmarkMarkdown(BENCH_FILE, { status: 'pending' }, { ...ACCURACY, tersetFormat: '1.6' });
    expect(older).not.toContain('## Answer accuracy');
  });

  it('writes benchmark.md with no earlier-format section, and points to the archive', () => {
    const text = benchmarkMarkdown(BENCH_FILE, CLAUDE);
    expect(text).not.toMatch(/Earlier runs, Terset|## Stress test|## Mixed rows|## Budgets/u);
    expect(text).not.toMatch(/Terset 1\.[0-6](?!\d)/u);
    expect(text).toContain(ARCHIVE_NOTE);
    expect(ARCHIVE_NOTE).toContain(PUBLISHED_RUNS_URL);
  });

  it('keeps earlier-run tags out of the README', () => {
    expect(README).not.toMatch(/Earlier runs, Terset/u);
  });

  it('describes /workload with no earlier runs', () => {
    const { description } = PAGE_SEO['/workload'];
    expect(description).not.toMatch(/earlier runs/iu);
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });
});
