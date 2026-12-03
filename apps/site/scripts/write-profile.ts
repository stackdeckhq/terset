// Builds src/data/write-profile-results.json from the published write profile run.
//
//   pnpm accuracy
//
// The run asked each model to write the same 60 frozen record sets as JSON, TOON and
// the write profile. Every answer is scored again against its frozen task, and the
// published report must match the one the harness writes from the run. Any difference
// stops the script. Importing this file writes nothing; only running it does.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { markdown, outputResultSchema } from '../../../bench/src/output/run.ts';
import { scoreAnswer } from '../../../bench/src/output/score.ts';
import { MODEL_IDS, OUTPUT_CAP, ROUND_THREE_ARMS, TASK_COUNT, outputTaskSchema } from '../../../bench/src/output/schema.ts';
import { WRITE_PROFILE_FORMS } from '../src/data/accuracy-ids.ts';
import { WriteProfileFileSchema } from '../src/data/write-profile-schema.ts';
import { equalField } from './accuracy-runs.ts';

const TASKS_PATH = 'bench/data/output-3';
export const WRITE_PROFILE_PUBLISHED_RUN = { path: 'bench/published/2026-12-01/output3-2026-12-01.json' } as const;
export const WRITE_PROFILE_OUTPUT = new URL('../src/data/write-profile-results.json', import.meta.url);

const repoFile = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

/**
 * Checks the run against the frozen tasks and returns the site file.
 * `raw` replaces the published run, so a test can pass a changed copy.
 */
export async function buildWriteProfile(raw: unknown = JSON.parse(repoFile(WRITE_PROFILE_PUBLISHED_RUN.path))) {
  const { path } = WRITE_PROFILE_PUBLISHED_RUN;
  const run = outputResultSchema.parse(raw);
  const tasks = z.array(outputTaskSchema).length(TASK_COUNT).parse(JSON.parse(repoFile(`${TASKS_PATH}/tasks.json`)));
  if (run.runId !== basename(path, '.json')) throw new Error(`${path} holds run ${run.runId}`);
  equalField(run.mode, 'http', `${run.runId} mode`);
  equalField(run.status, 'complete', `${run.runId} status`);
  equalField(run.round, '3', `${run.runId} round`);
  equalField(run.reason, null, `${run.runId} stop reason`);
  equalField(run.attempts.length, 0, `${run.runId} failed calls`);
  equalField(run.models.map(({ id }) => id), [...MODEL_IDS], `${run.runId} models`);
  equalField(run.budgets.perCallMaxOutputTokens, OUTPUT_CAP, `${run.runId} output cap`);
  equalField([...WRITE_PROFILE_FORMS], [...ROUND_THREE_ARMS], `${run.runId} answer forms`);
  equalField(run.plannedCalls, tasks.length * ROUND_THREE_ARMS.length * MODEL_IDS.length, `${run.runId} planned calls`);
  equalField(run.rows.length, run.plannedCalls, `${run.runId} answered calls`);
  equalField(run.budgetUsed.calls, run.rows.length, `${run.runId} charged calls`);
  equalField(repoFile(path.replace(/\.json$/u, '.md')), markdown(run), `${run.runId} report`);

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const seen = new Set<string>();
  for (const row of run.rows) {
    const key = `${row.model} ${row.arm} ${row.taskId}`;
    const task = byId.get(row.taskId);
    const arm = ROUND_THREE_ARMS.find((form) => form === row.arm);
    if (task === undefined || arm === undefined) throw new Error(`${run.runId} ${key}: not a frozen task and form`);
    if (seen.has(key)) throw new Error(`${run.runId} ${key}: task was answered twice`);
    seen.add(key);
    const scored = await scoreAnswer(task, arm, row, row.cutOff, '3');
    const fields = ['parsed', 'exact', 'recordsRight', 'recordCount', 'recordShare', 'error'] as const;
    if (fields.some((field) => row[field] !== scored[field])) throw new Error(`${run.runId} ${key}: score differs from the run`);
  }

  const publishedPath = dirname(path);
  return WriteProfileFileSchema.parse({
    runId: run.runId,
    runOn: basename(publishedPath),
    publishedPath,
    tasksPath: TASKS_PATH,
    tasks: tasks.length,
    shapes: [...new Set(tasks.map((task) => task.id.split('-')[0]))],
    recordCounts: [...new Set(tasks.map((task) => task.records.length))].sort((a, b) => a - b),
    perCallMaxOutputTokens: run.budgets.perCallMaxOutputTokens,
    calls: run.rows.length,
    failedCalls: run.attempts.length,
    models: run.models.map(({ id }) => {
      const score = (form: (typeof WRITE_PROFILE_FORMS)[number]) => {
        const rows = run.rows.filter((row) => row.model === id && row.arm === form);
        if (rows.length !== tasks.length) throw new Error(`${id} ${form}: ${String(rows.length)} answers for ${String(tasks.length)} tasks`);
        return { exact: rows.filter((row) => row.exact).length, outputTokens: rows.reduce((sum, row) => sum + row.outputTokens, 0) };
      };
      return { id, scores: { json: score('json'), toon: score('toon'), profile: score('profile') } };
    }),
  });
}

/** The file `pnpm accuracy` writes, as text. */
export async function writeProfileText(): Promise<string> {
  return `${JSON.stringify(await buildWriteProfile(), null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(WRITE_PROFILE_OUTPUT, await writeProfileText());
  console.log('Updated the write profile result.');
}
