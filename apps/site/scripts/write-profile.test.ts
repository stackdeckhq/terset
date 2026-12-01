import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WRITE_PROFILE_OUTPUT, WRITE_PROFILE_PUBLISHED_RUN, buildWriteProfile, writeProfileText } from './write-profile.ts';

interface RawRun {
  rows: { arm: string; text: string; exact: boolean }[];
  attempts: unknown[];
  round: string;
}

const rawRun = (): RawRun => JSON.parse(readFileSync(new URL(`../../../${WRITE_PROFILE_PUBLISHED_RUN.path}`, import.meta.url), 'utf8')) as RawRun;

describe('write profile data', () => {
  it('keeps the site data byte-identical to a rebuild from the published run', async () => {
    expect(readFileSync(WRITE_PROFILE_OUTPUT, 'utf8')).toBe(await writeProfileText());
  });

  it('takes every figure from the run on the frozen round-three tasks', async () => {
    const file = await buildWriteProfile();
    expect([file.runId, file.runOn, file.publishedPath, file.tasksPath]).toEqual(['output3-2026-12-01', '2026-12-01', 'bench/published/2026-12-01', 'bench/data/output-3']);
    expect([file.tasks, file.calls, file.failedCalls, file.perCallMaxOutputTokens]).toEqual([60, 360, 0, 8192]);
    expect(file.shapes).toEqual(['even', 'missing', 'awkward', 'nested', 'optional', 'lookalike']);
    expect(file.recordCounts).toEqual([5, 25, 100]);
    expect(file.models.map(({ id, scores }) => [id, scores.json.exact, scores.toon.exact, scores.profile.exact])).toEqual([
      ['claude-opus-5-5', 60, 60, 60],
      ['gpt-6.2-sol', 60, 60, 60],
    ]);
    expect(file.models.map(({ scores }) => [scores.json.outputTokens, scores.toon.outputTokens, scores.profile.outputTokens])).toEqual([
      [82_559, 69_982, 43_579],
      [57_547, 49_281, 30_784],
    ]);
  });

  it('refuses an answer whose score no longer matches it', async () => {
    const run = rawRun();
    const row = run.rows.find((item) => item.arm === 'profile');
    if (row === undefined) throw new Error('No profile row');
    row.text = 'not rows';
    await expect(buildWriteProfile(run)).rejects.toThrow(/score differs/u);
  });

  it('refuses a run from another round or with a failed call', async () => {
    const other = rawRun();
    other.round = '2';
    await expect(buildWriteProfile(other)).rejects.toThrow(/round/u);
    const failed = rawRun();
    failed.attempts.push({ model: 'gpt-6.2-sol', arm: 'json', taskId: 'even-5-20261206', status: 'failed', inputTokens: 1, outputTokens: 1 });
    await expect(buildWriteProfile(failed)).rejects.toThrow(/failed calls/u);
  });

  it('refuses a run whose published report differs from the run', async () => {
    const run = rawRun();
    const row = run.rows.find((item) => item.exact);
    if (row === undefined) throw new Error('No exact row');
    row.exact = false;
    await expect(buildWriteProfile(run)).rejects.toThrow(/report/u);
  });
});
