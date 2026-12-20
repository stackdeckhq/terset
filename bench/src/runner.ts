import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Client } from './clients.ts';
import { SubscriptionTurnError } from './subscription.ts';
import { loadSuite } from './data.ts';
import type { SuiteRecord } from './data.ts';
import { fingerprint, key, reserveInput } from './plan.ts';
import type { Task } from './plan.ts';
import { markdown, summaries } from './report.ts';
import { budgetsSchema, collectionSchema, DEFAULT_TERSET_FORMAT, encodersSchema, inputReservationSchema, modelSchema, responseSchema, resultSchema, runIdSchema } from './schema.ts';
import type { Budgets, Collection, Encoders, Failure, InputReservation, Response, Result, Row, TersetFormat, TersetRules, Usage } from './schema.ts';
import { score } from './scoring.ts';

async function installedVersion(name: keyof Encoders): Promise<string> {
  const manifest = JSON.parse(await readFile(new URL(`../node_modules/${name}/package.json`, import.meta.url), 'utf8')) as unknown;
  const version: unknown = manifest && typeof manifest === 'object' ? Reflect.get(manifest, 'version') : undefined;
  if (!manifest || typeof manifest !== 'object' || Reflect.get(manifest, 'name') !== name || typeof version !== 'string') {
    throw new Error(`Cannot read installed ${name}`);
  }
  return version;
}

export async function installedEncoders(): Promise<Encoders> {
  return encodersSchema.parse({
    '@toon-format/toon': await installedVersion('@toon-format/toon'),
    '@stackdeck/terset': await installedVersion('@stackdeck/terset'),
  });
}

export function budgetStop(used: Usage, budgets: Budgets, inputReservation: number): string | null {
  if (!Number.isSafeInteger(inputReservation) || inputReservation < 0) throw new Error('Invalid input token reservation');
  if (used.calls + 1 > budgets.maxCalls) return 'max calls';
  if (used.inputTokens + inputReservation > budgets.maxInputTokens) return 'max input tokens';
  if (used.outputTokens + budgets.perCallMaxOutputTokens > budgets.maxOutputTokens) return 'max output tokens';
  return null;
}

function rowKey(row: Pick<Row, 'model' | 'format' | 'dataset' | 'questionId'>): string {
  return JSON.stringify([row.model, row.format, row.dataset, row.questionId]);
}

export async function readSavedRun(directory: string, runId: string): Promise<Result | undefined> {
  const path = join(directory, `${runIdSchema.parse(runId)}.json`);
  let text: string;
  try { text = await readFile(path, 'utf8'); }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
  try { return resultSchema.parse(JSON.parse(text) as unknown); }
  catch { throw new Error('Invalid result file'); }
}

export async function run(options: {
  runId: string; directory: string; tasks: Task[]; client: Client; mode: Result['mode']; budgets: Budgets;
  inputReservation?: InputReservation; suite?: SuiteRecord;
  collection?: Collection; concurrency?: number; signal?: AbortSignal;
  onProgress?: (recorded: number, planned: number) => void;
  /** The Terset format the tasks were planned with. The fingerprint already covers the prompts. */
  tersetFormat?: TersetFormat;
  tersetRules?: TersetRules;
}): Promise<Result> {
  const runId = runIdSchema.parse(options.runId);
  for (const task of options.tasks) modelSchema.parse(task.model);
  const budgets = budgetsSchema.parse(options.budgets);
  const inputReservation = inputReservationSchema.parse(options.inputReservation ?? {});
  const collection = collectionSchema.optional().parse(options.collection);
  const transport = options.mode === 'fake' || options.mode === 'http' ? undefined : `${options.mode}-cli-subscription`;
  if (collection?.transport !== transport) throw new Error('Collection metadata must match the benchmark mode');
  const concurrency = options.concurrency ?? 1;
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error('Concurrency must be a positive integer');
  if (options.client.maxOutputTokens !== budgets.perCallMaxOutputTokens) throw new Error('Client output cap must equal the run per-call output limit');
  const suite = options.suite ?? loadSuite();
  const tersetRules = options.tersetRules ?? 'on';
  const digest = fingerprint(options.tasks, options.mode, budgets.perCallMaxOutputTokens, suite, tersetRules);
  const encoders = await installedEncoders();
  await mkdir(options.directory, { recursive: true });
  const jsonPath = join(options.directory, `${runId}.json`);
  const markdownPath = join(options.directory, `${runId}.md`);
  // Exclusive creation protects this run id against concurrent invocations.
  const lockPath = join(options.directory, `${runId}.lock`);
  let lock;
  try {
    const { open } = await import('node:fs/promises');
    lock = await open(lockPath, 'wx');
  } catch { throw new Error('Run id is locked; use a different id or finish the existing run'); }
  try {
    let result: Result = {
      version: 1, runId, fingerprint: digest, mode: options.mode, status: 'partial', reason: null,
      plannedCalls: options.tasks.length, budgets, budgetUsed: { calls: 0, inputTokens: 0, outputTokens: 0 }, rows: [], failures: [],
    };
    const existing = await readSavedRun(options.directory, runId);
    if (existing !== undefined) {
      result = existing;
      if (result.tersetFormat !== undefined && options.tersetFormat !== undefined && result.tersetFormat !== options.tersetFormat) {
        throw new Error('Terset format differs from the saved run');
      }
      if ((result.tersetRules ?? 'on') !== tersetRules) throw new Error('Terset rules differ from the saved run');
      if (result.fingerprint !== digest || result.runId !== runId) throw new Error('Run id belongs to a different plan, model configuration, or mode');
      if (JSON.stringify(result.collection) !== JSON.stringify(collection)) {
        throw new Error('Collection settings changed since this run started; use a new run id');
      }
      if (result.encoders && JSON.stringify(result.encoders) !== JSON.stringify(encoders)) {
        throw new Error('Encoder versions changed since this run started; use a new run id');
      }
      result.budgets = budgets;
    }
    const tasksByKey = new Map(options.tasks.map(task => [key(task), task]));
    const done = new Set<string>();
    for (const row of result.rows) {
      const id = rowKey(row);
      const task = tasksByKey.get(id);
      if (!task || done.has(id) || task.question.groundTruth !== row.expected
        || score(row.text, task.question) !== row.correct) throw new Error('Result rows do not match the plan');
      if (collection && (row.toolInvocations !== 0 || row.inputTokens !== task.estimatedInputTokens || row.outputTokens === 0)) {
        throw new Error('Subscription rows do not match the collection settings');
      }
      done.add(id);
    }
    for (const failure of result.failures) {
      if (!tasksByKey.has(rowKey(failure))) throw new Error('Failed calls do not match the plan');
    }
    const recorded = [...result.rows, ...result.failures];
    if (result.budgetUsed.calls < recorded.length
      || result.budgetUsed.inputTokens < recorded.reduce((n, row) => n + row.inputTokens, 0)
      || result.budgetUsed.outputTokens < recorded.reduce((n, row) => n + row.outputTokens, 0)) throw new Error('Invalid persisted budget accounting');
    if (budgets.maxCalls < result.budgetUsed.calls || budgets.maxInputTokens < result.budgetUsed.inputTokens
      || budgets.maxOutputTokens < result.budgetUsed.outputTokens) throw new Error('Cannot set run limits below recorded usage');
    const taskOrder = new Map(options.tasks.map((task, index) => [key(task), index]));
    async function save(final = false): Promise<void> {
      result.rows.sort((a, b) => (taskOrder.get(rowKey(a)) ?? 0) - (taskOrder.get(rowKey(b)) ?? 0));
      const document = { ...result,
        models: [...new Map(options.tasks.map(task => [task.model.id, task.model])).values()],
        ...suite.source, suite: suite.name, dataHashes: suite.hashes, tokenizer: 'o200k_base',
        summary: summaries(result.rows, options.tasks) };
      await writeFile(`${jsonPath}.tmp`, `${JSON.stringify(document, null, 2)}\n`);
      await rename(`${jsonPath}.tmp`, jsonPath);
      if (final) {
        await writeFile(`${markdownPath}.tmp`, markdown(result, options.tasks));
        await rename(`${markdownPath}.tmp`, markdownPath);
      }
    }
    result.status = 'partial';
    result.suite = suite.name;
    result.encoders = encoders;
    result.tersetFormat ??= options.tersetFormat ?? DEFAULT_TERSET_FORMAT;
    result.tersetRules = tersetRules;
    result.reason = null;
    result.inputReservation = inputReservation;
    if (collection) result.collection = collection;
    const questions = new Map<string, Task[]>();
    for (const task of options.tasks) {
      const id = JSON.stringify([task.question.dataset, task.question.id]);
      const group = questions.get(id) ?? [];
      group.push(task);
      questions.set(id, group);
    }
    const started = new Set([...result.rows, ...result.failures].map(row => JSON.stringify([row.dataset, row.questionId])));
    const groups = [...questions].sort(([a], [b]) => Number(started.has(b)) - Number(started.has(a)))
      .map(([, group]) => group.filter(task => !done.has(key(task))).map(task => ({
        task, reservation: reserveInput(task.estimatedInputTokens, inputReservation),
      }))).filter(group => group.length > 0);

    type Pending = { task: Task; reservation: number };
    type Settlement = { attempt: Failure; task: Task } & (
      { answer: Response } | { error: unknown }
    );
    const active = new Map<Failure, Promise<Settlement>>();
    let groupIndex = 0;
    let pending: Pending[] = [];
    let failureReason: string | null = null;
    let budgetReason: string | null = null;
    function questionBudgetStop(group: Pending[]): string | null {
      const projected = { ...result.budgetUsed };
      for (const { reservation } of group) {
        const stop = budgetStop(projected, budgets, reservation);
        if (stop) return stop;
        projected.calls++;
        projected.inputTokens += reservation;
        projected.outputTokens += budgets.perCallMaxOutputTokens;
      }
      return null;
    }

    async function ask(task: Task, attempt: Failure): Promise<Settlement> {
      try {
        const answer = responseSchema.parse(await options.client.ask(task.model, task.prompt));
        if (collection && (answer.toolInvocations !== 0 || answer.inputTokens !== task.estimatedInputTokens || answer.outputTokens === 0)) {
          throw new SubscriptionTurnError('Subscription answer does not match the collection settings');
        }
        return { attempt, task, answer };
      } catch (error) { return { attempt, task, error }; }
    }

    const reservedReason = 'request failed or interrupted; usage reserved';
    // Only this loop mutates the checkpoint. Each attempt is written before
    // dispatch and each accepted answer is written as soon as it is collected.
    while (active.size > 0 || pending.length > 0 || groupIndex < groups.length) {
      while (active.size < concurrency && !failureReason && !options.signal?.aborted) {
        if (pending.length === 0) {
          const group = groups[groupIndex];
          if (!group) break;
          // Admit every missing format before starting a question. Active
          // requests already count against the projected budget.
          budgetReason = questionBudgetStop(group);
          if (budgetReason) break;
          pending = group;
          groupIndex++;
        }
        const next = pending[0];
        if (!next) break;
        const { task, reservation } = next;
        budgetReason = budgetStop(result.budgetUsed, budgets, reservation);
        if (budgetReason) break;
        pending.shift();
        result.budgetUsed.calls++;
        result.budgetUsed.inputTokens += reservation;
        result.budgetUsed.outputTokens += budgets.perCallMaxOutputTokens;
        const attempt: Failure = { model: task.model.id, format: task.format, dataset: task.question.dataset,
          questionId: task.question.id, status: 'reserved',
          inputTokens: reservation, outputTokens: budgets.perCallMaxOutputTokens };
        result.failures.push(attempt);
        result.reason = reservedReason;
        await save();
        active.set(attempt, ask(task, attempt));
      }
      if (active.size === 0) break;
      const settlement = await Promise.race(active.values());
      const { attempt, task } = settlement;
      active.delete(attempt);
      if ('error' in settlement) {
        attempt.status = 'failed';
        if (settlement.error instanceof SubscriptionTurnError) attempt.diagnostic = settlement.error.message;
        failureReason ??= attempt.diagnostic ? `request failed: ${attempt.diagnostic}; usage reserved` : reservedReason;
      } else {
        const { answer } = settlement;
        const reservation = attempt.inputTokens;
        result.failures.splice(result.failures.indexOf(attempt), 1);
        result.rows.push({ ...answer, model: task.model.id, format: task.format, dataset: task.question.dataset,
          questionId: task.question.id, expected: task.question.groundTruth, correct: score(answer.text, task.question),
          reservedInputTokens: reservation });
        result.budgetUsed.inputTokens += answer.inputTokens - reservation;
        result.budgetUsed.outputTokens += answer.outputTokens - budgets.perCallMaxOutputTokens;
        if (answer.inputTokens > reservation) {
          await appendFile(join(options.directory, `${runId}.log`),
            `Warning: reported input ${answer.inputTokens} exceeds reservation ${reservation}; call ${result.budgetUsed.calls}.\n`);
        }
      }
      result.reason = failureReason ?? (active.size > 0 ? reservedReason : null);
      await save();
      if ('answer' in settlement) options.onProgress?.(result.rows.length, result.plannedCalls);
    }
    result.reason = failureReason ?? (options.signal?.aborted && result.rows.length !== result.plannedCalls
      ? 'interrupted; checkpoint saved' : budgetReason);
    if (result.reason === null) result.status = 'complete';
    await save(true);
    return result;
  } finally {
    await lock.close();
    const { unlink } = await import('node:fs/promises');
    await unlink(lockPath);
  }
}
