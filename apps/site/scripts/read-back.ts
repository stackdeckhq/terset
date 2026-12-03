// Builds src/data/read-back-results.json from the published read-back run.
//
//   pnpm accuracy
//
// The run gave one model the same 60 frozen record sets as JSON, TOON and Terset, and
// asked for them back as JSON. Every answer is scored again against its frozen task,
// and the published report must match the one the harness writes from the run. Any
// difference stops the script. Importing this file writes nothing; only running it does.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { emptyCellCounts, scoreReadAnswer } from '../../../bench/src/output/read-back.ts';
import { markdown, outputResultSchema } from '../../../bench/src/output/run.ts';
import { CELL_STATES, OUTPUT_CAP, READ_ARMS, READ_MODEL_IDS, READ_ROUND, TASK_COUNT, readTaskSchema } from '../../../bench/src/output/schema.ts';
import { READ_BACK_ARMS, READ_BACK_MODEL, ReadBackFileSchema } from '../src/data/read-back-schema.ts';
import { equalField } from './accuracy-runs.ts';

const TASKS_PATH = 'bench/data/output-4';
export const READ_BACK_PUBLISHED_RUN = { path: 'bench/published/2026-12-02/readback-2026-12-02.json' } as const;
export const READ_BACK_OUTPUT = new URL('../src/data/read-back-results.json', import.meta.url);

const repoFile = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

/**
 * Checks the run against the frozen tasks and returns the site file.
 * `raw` replaces the published run, so a test can pass a changed copy.
 */
export function buildReadBack(raw: unknown = JSON.parse(repoFile(READ_BACK_PUBLISHED_RUN.path))) {
  const { path } = READ_BACK_PUBLISHED_RUN;
  const run = outputResultSchema.parse(raw);
  const tasks = z.array(readTaskSchema).length(TASK_COUNT).parse(JSON.parse(repoFile(`${TASKS_PATH}/tasks.json`)));
  if (run.runId !== basename(path, '.json')) throw new Error(`${path} holds run ${run.runId}`);
  equalField(run.mode, 'http', `${run.runId} mode`);
  equalField(run.status, 'complete', `${run.runId} status`);
  equalField(run.round, READ_ROUND, `${run.runId} round`);
  equalField(run.reason, null, `${run.runId} stop reason`);
  equalField(run.attempts.length, 0, `${run.runId} failed calls`);
  equalField(run.models.map(({ id }) => id), [...READ_MODEL_IDS], `${run.runId} models`);
  equalField([READ_BACK_MODEL], [...READ_MODEL_IDS], `${run.runId} model`);
  equalField(run.budgets.perCallMaxOutputTokens, OUTPUT_CAP, `${run.runId} output cap`);
  equalField([...READ_BACK_ARMS], [...READ_ARMS], `${run.runId} arms`);
  equalField(run.plannedCalls, tasks.length * READ_ARMS.length, `${run.runId} planned calls`);
  equalField(run.rows.length, run.plannedCalls, `${run.runId} answered calls`);
  equalField(run.budgetUsed.calls, run.rows.length, `${run.runId} charged calls`);
  equalField(repoFile(path.replace(/\.json$/u, '.md')), markdown(run), `${run.runId} report`);

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const seen = new Set<string>();
  for (const row of run.rows) {
    const key = `${row.model} ${row.arm} ${row.taskId}`;
    const task = byId.get(row.taskId);
    if (task === undefined || !READ_ARMS.some((arm) => arm === row.arm)) throw new Error(`${run.runId} ${key}: not a frozen task and arm`);
    if (seen.has(key)) throw new Error(`${run.runId} ${key}: task was answered twice`);
    seen.add(key);
    const scored = scoreReadAnswer(task, row, row.cutOff);
    const fields = ['parsed', 'exact', 'recordsRight', 'recordCount', 'recordShare', 'error'] as const;
    if (fields.some((field) => row[field] !== scored[field]) || JSON.stringify(row.cells) !== JSON.stringify(scored.cells)) {
      throw new Error(`${run.runId} ${key}: score differs from the run`);
    }
  }

  const publishedPath = dirname(path);
  const score = (arm: (typeof READ_ARMS)[number]) => {
    const rows = run.rows.filter((row) => row.arm === arm);
    if (rows.length !== tasks.length) throw new Error(`${arm}: ${String(rows.length)} answers for ${String(tasks.length)} tasks`);
    const cells = emptyCellCounts();
    for (const row of rows) {
      if (row.cells === undefined) throw new Error(`${arm} ${row.taskId}: no cell counts`);
      for (const from of CELL_STATES) for (const to of CELL_STATES) cells.from[from][to] += row.cells.from[from][to];
      cells.valueChanged += row.cells.valueChanged;
      cells.extraKeys += row.cells.extraKeys;
    }
    const sum = (pick: (row: (typeof rows)[number]) => number): number => rows.reduce((total, row) => total + pick(row), 0);
    return {
      parsed: sum((row) => Number(row.parsed)),
      exactSets: sum((row) => Number(row.exact)),
      recordsRight: sum((row) => row.recordsRight),
      inputTokens: sum((row) => row.inputTokens),
      outputTokens: sum((row) => row.outputTokens),
      cutOff: sum((row) => Number(row.cutOff)),
      ...cells,
    };
  };
  return ReadBackFileSchema.parse({
    runId: run.runId,
    runOn: basename(publishedPath),
    publishedPath,
    tasksPath: TASKS_PATH,
    tasks: tasks.length,
    records: tasks.reduce((total, task) => total + task.records.length, 0),
    shapes: [...new Set(tasks.map((task) => task.id.split('-')[0]))],
    recordCounts: [...new Set(tasks.map((task) => task.records.length))].sort((a, b) => a - b),
    perCallMaxOutputTokens: run.budgets.perCallMaxOutputTokens,
    calls: run.rows.length,
    failedCalls: run.attempts.length,
    model: READ_BACK_MODEL,
    arms: Object.fromEntries(READ_ARMS.map((arm) => [arm, score(arm)])),
  });
}

/** The file `pnpm accuracy` writes, as text. */
export function readBackText(): string {
  return `${JSON.stringify(buildReadBack(), null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(READ_BACK_OUTPUT, readBackText());
  console.log('Updated the read-back result.');
}
