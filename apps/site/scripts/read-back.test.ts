import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { READ_BACK_ARMS } from '../src/data/read-back-schema.ts';
import { READ_BACK_OUTPUT, READ_BACK_PUBLISHED_RUN, buildReadBack, readBackText } from './read-back.ts';

interface RawRun {
  rows: { arm: string; taskId: string; text: string; exact: boolean }[];
  attempts: unknown[];
  round: string;
}

/** Source cells in the 60 frozen tasks: missing keys, empty text, null, values. */
const SOURCE_CELLS = [1952, 1211, 1345, 7512];

const rawRun =(): RawRun => JSON.parse(readFileSync(new URL(`../../../${READ_BACK_PUBLISHED_RUN.path}`, import.meta.url), 'utf8')) as RawRun;

describe('read-back data', () => {
  it('keeps the site data byte-identical to a rebuild from the published run', () => {
    expect(readFileSync(READ_BACK_OUTPUT, 'utf8')).toBe(readBackText());
  });

  it('takes every figure from the run on the frozen round-four tasks', () => {
    const file = buildReadBack();
    expect([file.runId, file.runOn, file.publishedPath, file.tasksPath]).toEqual(['readback-2026-12-02', '2026-12-02', 'bench/published/2026-12-02', 'bench/data/output-4']);
    expect([file.tasks, file.records, file.calls, file.failedCalls, file.perCallMaxOutputTokens]).toEqual([60, 2600, 240, 0, 8192]);
    expect(file.shapes).toEqual(['sparse', 'absent', 'empty', 'null', 'mixed', 'adjacent']);
    expect(file.recordCounts).toEqual([5, 25, 100]);
    // No arm can check more source cells of a kind than the tasks hold.
    const checked = (arm: (typeof READ_BACK_ARMS)[number]): number[] => Object.values(file.arms[arm].from)
      .map((became) => Object.values(became).reduce((sum, count) => sum + count, 0));
    for (const arm of READ_BACK_ARMS) {
      for (const [index, count] of checked(arm).entries()) expect(count).toBeLessThanOrEqual(SOURCE_CELLS[index] ?? 0);
    }
  });

  it('refuses an answer whose score no longer matches it', () => {
    const run = rawRun();
    const row = run.rows.find((item) => item.arm === 'read-terset');
    if (row === undefined) throw new Error('No Terset row');
    row.text = '[]';
    expect(() => buildReadBack(run)).toThrow(/score differs/u);
  });

  it('refuses a run from another round or with a failed call', () => {
    const other = rawRun();
    other.round = '3';
    expect(() => buildReadBack(other)).toThrow(/round/u);
    const failed = rawRun();
    failed.attempts.push({ model: 'gpt-6.2-sol', arm: 'read-json', taskId: 'sparse-5-20261210', status: 'failed', inputTokens: 1, outputTokens: 1 });
    expect(() => buildReadBack(failed)).toThrow(/failed calls/u);
  });

  it('refuses a run whose published report differs from the run', () => {
    const run = rawRun();
    const row = run.rows.find((item) => item.exact);
    if (row === undefined) throw new Error('No exact row');
    row.exact = false;
    expect(() => buildReadBack(run)).toThrow(/report/u);
  });
});
