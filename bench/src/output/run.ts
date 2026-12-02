import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { encode } from '@stackdeck/terset';
import { encode as encodeToon } from '@toon-format/toon';
import { z } from 'zod';
import sampleConfig from '../../models.sample.json' with { type: 'json' };
import { fakeClient, httpClient } from '../clients.ts';
import type { Client } from '../clients.ts';
import { hash } from '../data.ts';
import { estimateInputTokens } from '../formats.ts';
import type { Prompt } from '../formats.ts';
import { estimateCost, reserveInput } from '../plan.ts';
import { budgetStop } from '../runner.ts';
import { budgetsSchema, configSchema, inputReservationSchema, modelSchema, responseSchema, runIdSchema, usageSchema } from '../schema.ts';
import type { Budgets, InputReservation, Model, Usage } from '../schema.ts';
import { makeOutputPrompt, outputDataUrl } from './freeze.ts';
import { makeReadPrompt, READ_DATA_URL, READ_RULE, readReportLines, scoreReadAnswer } from './read-back.ts';
import type { writeRows } from './rows.ts';
import { scoreAnswer } from './score.ts';
import {
  ARMS, armSchema, cellCountsSchema, isReadArm, MAX_EXTRA_MISSES, MIN_TOKEN_SAVINGS_PERCENT, MODEL_IDS, OUTPUT_CAP,
  outputTaskSchema, PASS_RULE, PROFILE_WIN_RULE, READ_ARMS, READ_MODEL_IDS, READ_ROUND, readArmSchema, readTaskSchema,
  ROUND_ONE_ARMS, ROUND_THREE_ARMS, runRoundSchema, TASK_COUNT, WIN_RULE,
} from './schema.ts';
import type { Arm, OutputTask, ReadArm, ReadTask, Round, RunRound } from './schema.ts';

const responseWithLimit = responseSchema.extend({ limitReached: z.boolean().optional() });
const count = z.number().int().nonnegative();
const callIdentity = z.object({ model: z.string(), arm: z.union([armSchema, readArmSchema]), taskId: z.string() });
const rowSchema = responseSchema.extend({
  ...callIdentity.shape, parsed: z.boolean(), exact: z.boolean(), recordsRight: count,
  recordCount: count, recordShare: z.number().min(0).max(1), cutOff: z.boolean(), error: z.string().nullable(),
  // Round four only: what each source cell became in the answer.
  cells: cellCountsSchema.optional(),
});
const attemptSchema = callIdentity.extend({
  status: z.enum(['reserved', 'failed']), inputTokens: count, outputTokens: count,
});
export const outputResultSchema = z.object({
  version: z.literal(1), runId: runIdSchema, fingerprint: z.string(),
  round: runRoundSchema.optional(),
  mode: z.enum(['fake', 'http']), status: z.enum(['partial', 'complete']), reason: z.string().nullable(),
  models: z.array(modelSchema).min(1), plannedCalls: count, budgets: budgetsSchema,
  inputReservation: inputReservationSchema, budgetUsed: usageSchema,
  rows: z.array(rowSchema), attempts: z.array(attemptSchema),
});
type Result = z.infer<typeof outputResultSchema>;
type Identity = z.infer<typeof callIdentity>;
interface Sized { model: Model; prompt: Prompt; estimatedInputTokens: number; reservedInputTokens: number }
interface WriteCall extends Sized { arm: Arm; task: OutputTask }
interface ReadCall extends Sized { arm: ReadArm; task: ReadTask }
type Call = WriteCall | ReadCall;

function isReadCall(call: Call): call is ReadCall {
  return isReadArm(call.arm);
}

function callIdentityFor(call: Call): Identity {
  return { model: call.model.id, arm: call.arm, taskId: call.task.id };
}

function callKey({ model, arm, taskId }: Identity): string {
  return JSON.stringify([model, arm, taskId]);
}

function writeArmsFor(round: Round): readonly Arm[] {
  return round === '1' ? ROUND_ONE_ARMS : round === '2' ? ARMS : ROUND_THREE_ARMS;
}

function armsFor(round: RunRound): readonly (Arm | ReadArm)[] {
  return round === READ_ROUND ? READ_ARMS : writeArmsFor(round);
}

export function markdown(result: Result): string {
  const round = result.round ?? '1';
  const lines = [`# ${round === READ_ROUND ? 'Model read-back test' : 'Model output test'} (${result.mode})`, '',
    `Run ${result.runId} is ${result.status}. ${result.rows.length}/${result.plannedCalls} answers recorded.`, ''];
  if (result.reason) lines.push(`Run stopped: ${result.reason}.`, '');
  lines.push(round === '1' ? PASS_RULE : round === '2' ? WIN_RULE : round === '3' ? PROFILE_WIN_RULE : READ_RULE, '');
  for (const model of result.models) {
    lines.push(`## ${model.id}`, '',
      '| Arm | Parsed | Exact | Records right | Output tokens | Cut-off answers |',
      '| --- | ---: | ---: | ---: | ---: | ---: |');
    const counts = new Map(armsFor(round).map(arm => {
      const rows = result.rows.filter(row => row.model === model.id && row.arm === arm);
      const count = rows.reduce((sum, row) => ({
        calls: sum.calls + 1, parsed: sum.parsed + Number(row.parsed), exact: sum.exact + Number(row.exact),
        right: sum.right + row.recordsRight, records: sum.records + row.recordCount,
        tokens: sum.tokens + row.outputTokens, cutOff: sum.cutOff + Number(row.cutOff),
      }), { calls: 0, parsed: 0, exact: 0, right: 0, records: 0, tokens: 0, cutOff: 0 });
      return [arm, count] as const;
    }));
    for (const [arm, count] of counts) {
      lines.push(`| ${arm} | ${count.parsed}/${count.calls} | ${count.exact}/${count.calls} | ${count.right}/${count.records} | ${count.tokens} | ${count.cutOff} |`);
    }
    lines.push('');
    if (round === READ_ROUND) {
      lines.push(...readReportLines(result.rows.filter(row => row.model === model.id)));
      continue;
    }
    const json = counts.get('json');
    const full = [...counts.values()].every(count => count.calls === TASK_COUNT);
    if (round !== '1') {
      const contender = counts.get(round === '2' ? 'terset' : 'profile');
      const toon = counts.get('toon');
      if (!json || !contender || !toon || !full) {
        lines.push('Win rule: pending a full comparison.', '');
      } else {
        const win = contender.exact >= json.exact && contender.exact >= toon.exact
          && contender.tokens < json.tokens && contender.tokens < toon.tokens;
        lines.push(win ? 'Win rule: **win**.' : 'Win rule: **no win**.', '');
      }
      continue;
    }
    const rows = counts.get('rows');
    if (!json || !rows || !full || json.tokens === 0) {
      lines.push('Pass rule: pending a full comparison with reported JSON output tokens.', '');
      continue;
    }
    const extraMisses = json.exact - rows.exact;
    const savings = (1 - rows.tokens / json.tokens) * 100;
    const pass = extraMisses <= MAX_EXTRA_MISSES && rows.tokens * 100 <= json.tokens * (100 - MIN_TOKEN_SAVINGS_PERCENT);
    lines.push(`Pass rule: **${pass ? 'pass' : 'fail'}**. Rows had ${TASK_COUNT - rows.exact} exact misses, JSON had ${TASK_COUNT - json.exact}, and rows saved ${savings.toFixed(2)}% of JSON output tokens.`, '');
  }
  return lines.join('\n');
}

/** One call per model for a prompt, with its input estimate and reservation. */
function sized(prompt: Prompt, models: Model[], input: InputReservation): Sized[] {
  const estimatedInputTokens = estimateInputTokens(prompt);
  const reservedInputTokens = reserveInput(estimatedInputTokens, input);
  return models.map(model => ({ model, prompt, estimatedInputTokens, reservedInputTokens }));
}

function plannedCalls(tasks: OutputTask[], models: Model[], input: InputReservation, round: Round): WriteCall[][] {
  return tasks.map(task => writeArmsFor(round).flatMap(arm => {
    // Keep this key order: saved runs hash these calls into their fingerprint.
    return sized(makeOutputPrompt(task, arm), models, input).map(({ model, ...rest }) => ({ model, arm, task, ...rest }));
  }));
}

function plannedReadCalls(tasks: ReadTask[], models: Model[], input: InputReservation): ReadCall[][] {
  return tasks.map(task => READ_ARMS.flatMap(arm => {
    return sized(makeReadPrompt(task, arm), models, input).map(({ model, ...rest }) => ({ model, arm, task, ...rest }));
  }));
}

function describePlan(calls: Call[], input: InputReservation): string {
  const cost = estimateCost(calls, input, OUTPUT_CAP);
  const lines = [
    `Output test plan (o200k_base estimates exclude API framing, ${OUTPUT_CAP} output tokens reserved per call)`, '',
    '| Model | Calls | Estimated input tokens | Reserved input tokens | Reserved output tokens | Reserved USD |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  ];
  let estimated = 0;
  let reservedInput = 0;
  let reservedOutput = 0;
  for (const model of cost.models) {
    const subset = calls.filter(call => call.model.id === model.model);
    const tokens = subset.reduce((sum, call) => sum + call.estimatedInputTokens, 0);
    estimated += tokens;
    reservedInput += model.reservedInputTokens;
    reservedOutput += model.reservedOutputTokens;
    lines.push(`| ${model.model} | ${subset.length} | ${tokens} | ${model.reservedInputTokens} | ${model.reservedOutputTokens} | $${model.totalCost.toFixed(6)} |`);
  }
  lines.push(`| Total | ${calls.length} | ${estimated} | ${reservedInput} | ${reservedOutput} | $${cost.totalCost.toFixed(6)} |`);
  return lines.join('\n');
}

async function readSavedResult(path: string): Promise<Result | undefined> {
  let text: string;
  try { text = await readFile(path, 'utf8'); }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
  return outputResultSchema.parse(JSON.parse(text) as unknown);
}

function charge(used: Usage, inputTokens: number, outputTokens: number): void {
  used.calls++;
  used.inputTokens += inputTokens;
  used.outputTokens += outputTokens;
}

function processIsAlive(pid: number): boolean {
  try { process.kill(pid, 0); }
  catch (error) {
    if (error instanceof Error && 'code' in error) {
      if (error.code === 'ESRCH') return false;
      if (error.code === 'EPERM') return true;
    }
    throw error;
  }
  return true;
}

async function claimRun(directory: string, runId: string): Promise<string> {
  const legacy = `${runId}.lock`;
  const prefix = `${legacy}.`;
  const name = `${prefix}${process.pid}.${randomUUID()}`;
  const path = join(directory, name);
  // Publish before looking for competitors. Unique names let concurrent
  // resumes remove dead claims without removing each other's new claims.
  await writeFile(path, '', { flag: 'wx' });
  try {
    for (const entry of await readdir(directory)) {
      if (entry === legacy) throw new Error('Run id has an ownerless legacy lock');
      if (entry === name || !entry.startsWith(prefix)) continue;
      const owner = /^([1-9][0-9]*)\.[a-f0-9-]+$/.exec(entry.slice(prefix.length));
      if (!owner) continue;
      if (processIsAlive(Number(owner[1]))) throw new Error('Run id is locked by a live process');
      await rm(join(directory, entry), { force: true });
    }
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  }
  return path;
}

async function run(options: {
  directory: string; runId: string; groups: Call[][]; budgets: Budgets; mode: Result['mode']; round: RunRound;
  inputReservation: InputReservation; models: Model[]; client: Client;
}): Promise<Result> {
  const { directory, runId, groups, budgets, client, mode, inputReservation, models, round } = options;
  const calls = groups.flat();
  const fingerprint = hash(JSON.stringify({ mode, cap: client.maxOutputTokens, inputReservation, calls }));
  const jsonPath = join(directory, `${runId}.json`);
  await mkdir(directory, { recursive: true });
  const lockPath = await claimRun(directory, runId);
  try {
    const result: Result = await readSavedResult(jsonPath) ?? {
      version: 1, runId, fingerprint, mode, round, status: 'partial', reason: null, models, plannedCalls: calls.length,
      budgets, inputReservation, budgetUsed: { calls: 0, inputTokens: 0, outputTokens: 0 }, rows: [], attempts: [],
    };
    if (result.runId !== runId || result.fingerprint !== fingerprint || (result.round ?? '1') !== round) {
      throw new Error('Run id belongs to a different output plan or mode');
    }
    const valid = new Set(calls.map(call => callKey(callIdentityFor(call))));
    const done = new Set(result.rows.map(callKey));
    const accounted: Usage = { calls: 0, inputTokens: 0, outputTokens: 0 };
    for (const row of [...result.rows, ...result.attempts]) {
      if (!valid.has(callKey(row))) throw new Error('Saved output call is outside the plan');
      charge(accounted, row.inputTokens, row.outputTokens);
    }
    const used = result.budgetUsed;
    if (done.size !== result.rows.length || used.calls !== accounted.calls
      || used.inputTokens !== accounted.inputTokens || used.outputTokens !== accounted.outputTokens) {
      throw new Error('Invalid saved output usage');
    }
    if (budgets.maxCalls < used.calls || budgets.maxInputTokens < used.inputTokens || budgets.maxOutputTokens < used.outputTokens) {
      throw new Error('Cannot set run limits below recorded usage');
    }
    result.budgets = budgets;
    result.status = 'partial';
    result.reason = null;
    async function save(): Promise<void> {
      await writeFile(`${jsonPath}.tmp`, `${JSON.stringify(result, null, 2)}\n`);
      await rename(`${jsonPath}.tmp`, jsonPath);
    }
    async function finish(reason: string | null): Promise<Result> {
      result.reason = reason;
      result.status = reason === null ? 'complete' : 'partial';
      await save();
      const path = join(directory, `${runId}.md`);
      await writeFile(`${path}.tmp`, markdown(result));
      await rename(`${path}.tmp`, path);
      return result;
    }
    for (const group of groups) {
      const pending = group.filter(call => !done.has(callKey(callIdentityFor(call))));
      const projected = { ...used };
      // Reserve every pending arm for the task before starting it.
      for (const call of pending) {
        const stop = budgetStop(projected, budgets, call.reservedInputTokens);
        if (stop) return await finish(stop);
        charge(projected, call.reservedInputTokens, client.maxOutputTokens);
      }
      for (const call of pending) {
        const stop = budgetStop(used, budgets, call.reservedInputTokens);
        if (stop) return await finish(stop);
        const attempt: Result['attempts'][number] = { ...callIdentityFor(call), status: 'reserved',
          inputTokens: call.reservedInputTokens, outputTokens: client.maxOutputTokens };
        charge(used, attempt.inputTokens, attempt.outputTokens);
        result.attempts.push(attempt);
        result.reason = 'request failed or interrupted; usage reserved';
        await save();
        let answer;
        try { answer = responseWithLimit.parse(await client.ask(call.model, call.prompt)); }
        catch {
          attempt.status = 'failed';
          return await finish('request failed; usage reserved');
        }
        const { limitReached, ...response } = answer;
        const cutOff = limitReached ?? (mode === 'http' && response.outputTokens >= client.maxOutputTokens);
        let scores;
        if (isReadCall(call)) scores = scoreReadAnswer(call.task, response, cutOff);
        else if (round === READ_ROUND) throw new Error('Round four holds read-back calls only');
        else scores = await scoreAnswer(call.task, call.arm, response, cutOff, round);
        result.attempts.pop();
        result.rows.push({ ...callIdentityFor(call), ...response, ...scores });
        used.inputTokens += response.inputTokens - attempt.inputTokens;
        used.outputTokens += response.outputTokens - attempt.outputTokens;
        result.reason = null;
        await save();
      }
    }
    return await finish(null);
  } finally {
    await rm(lockPath, { force: true });
  }
}

function renderAnswer({ task, arm }: Call, encodeRows: typeof writeRows): string {
  switch (arm) {
    case 'json':
    case 'read-json':
    case 'read-toon':
    case 'read-terset':
    case 'read-terset-omit': return JSON.stringify(task.records);
    case 'toon': return encodeToon(task.records);
    case 'terset': return encode(task.records, { format: '1.5' });
    case 'rows':
    case 'profile': return encodeRows(task.records, task.columns);
  }
}

const budgetFlags = ['max-calls', 'max-input-tokens', 'max-output-tokens', 'per-call-max-output-tokens'] as const;
const flagNumber = z.string().regex(/^\d+$/).transform(Number).pipe(count).optional();
type Transport = Pick<Parameters<typeof httpClient>[0], 'fetch' | 'baseUrl' | 'apiKey'>;

export async function main(args: string[], log: (text: string) => void = console.log,
  directory = fileURLToPath(new URL('../../results/', import.meta.url)), transport?: Transport): Promise<Result | undefined> {
  const { values } = parseArgs({ args, options: {
    'dry-run': { type: 'boolean' }, fake: { type: 'boolean' }, http: { type: 'boolean' },
    config: { type: 'string' }, 'run-id': { type: 'string' }, help: { type: 'boolean' }, round: { type: 'string' },
    'max-calls': { type: 'string' }, 'max-input-tokens': { type: 'string' },
    'max-output-tokens': { type: 'string' }, 'per-call-max-output-tokens': { type: 'string' },
  } });
  if (values.help) {
    log('pnpm --dir bench output [--round 1|2|3|4] [--dry-run] [--fake | --http] [--config FILE] [--run-id ID]\n'
      + '  --max-calls N --max-input-tokens N --max-output-tokens N --per-call-max-output-tokens 8192\n'
      + 'Round three and fake mode are the defaults. HTTP mode requires explicit config and all four budget flags.\n'
      + 'Round four is the read-back test. It accepts gpt-6.2-sol only.');
    return;
  }
  if (values.fake && values.http) throw new Error('Choose either fake or HTTP mode');
  if (values.http && (!values.config || budgetFlags.some(flag => values[flag] === undefined))) {
    throw new Error('HTTP mode requires --config and all four explicit budget flags');
  }
  if ((flagNumber.parse(values['per-call-max-output-tokens']) ?? OUTPUT_CAP) !== OUTPUT_CAP) {
    throw new Error(`The frozen per-call output cap is ${OUTPUT_CAP}`);
  }
  const round = runRoundSchema.parse(values.round ?? '3');
  const allowed: readonly string[] = round === READ_ROUND ? READ_MODEL_IDS : MODEL_IDS;
  const config = configSchema.parse(values.config ? JSON.parse(await readFile(values.config, 'utf8')) as unknown : {
    ...sampleConfig,
    models: sampleConfig.models.map(model => model.id === 'gpt-6.1-sol' ? { ...model, id: MODEL_IDS[1] } : model)
      .filter(model => allowed.includes(model.id)),
  });
  const modelIds = config.models.map(model => model.id);
  if (!modelIds.every(id => allowed.includes(id))) throw new Error('Model is not allowed for this round');
  if (new Set(modelIds).size !== modelIds.length) throw new Error('Model ids must be unique');
  async function loadTasks<Task extends { id: string }>(data: URL, schema: z.ZodType<Task>): Promise<Task[]> {
    const source = await readFile(new URL('tasks.json', data), 'utf8');
    const tasks = z.array(schema).length(TASK_COUNT).parse(JSON.parse(source) as unknown);
    if (new Set(tasks.map(task => task.id)).size !== tasks.length) throw new Error('Task ids must be unique');
    return tasks;
  }
  const groups: Call[][] = round === READ_ROUND
    ? plannedReadCalls(await loadTasks(READ_DATA_URL, readTaskSchema), config.models, config.inputReservation)
    : plannedCalls(await loadTasks(outputDataUrl(round), outputTaskSchema), config.models, config.inputReservation, round);
  const calls = groups.flat();
  log(describePlan(calls, config.inputReservation));
  if (values['dry-run']) { log('Dry run: no calls made and no results written.'); return; }

  const budgets = budgetsSchema.parse({
    maxCalls: flagNumber.parse(values['max-calls']) ?? calls.length,
    maxInputTokens: flagNumber.parse(values['max-input-tokens']) ?? calls.reduce((sum, call) => sum + call.reservedInputTokens, 0),
    maxOutputTokens: flagNumber.parse(values['max-output-tokens']) ?? calls.length * OUTPUT_CAP,
    perCallMaxOutputTokens: OUTPUT_CAP,
  });
  const mode = values.http ? 'http' : 'fake';
  const runId = runIdSchema.parse(values['run-id'] ?? `${mode}-${new Date().toISOString().replaceAll(/[^a-zA-Z0-9]/g, '')}`);
  let client: Client;
  if (mode === 'http') {
    client = httpClient({ ...transport, maxOutputTokens: OUTPUT_CAP, reportOutputLimit: true });
  } else {
    const { writeRows: encodeRows } = await import('./rows.ts');
    const byPrompt = new Map(calls.map(call => [JSON.stringify(call.prompt), call]));
    client = fakeClient(prompt => {
      const call = byPrompt.get(JSON.stringify(prompt));
      if (!call) throw new Error('Missing fake answer');
      return renderAnswer(call, encodeRows);
    }, OUTPUT_CAP);
  }
  const result = await run({ directory, runId, groups, budgets, client, mode, round, ...config });
  log(markdown(result));
  log(`Results: ${join(directory, `${runId}.json`)}\nSummary: ${join(directory, `${runId}.md`)}`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(result => {
    if (result?.reason?.startsWith('request failed')) process.exitCode = 1;
  }).catch(() => {
    console.error('Output test failed. Check arguments, model config and any saved partial report. Details withheld.');
    process.exitCode = 1;
  });
}
