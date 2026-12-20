import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import fakeModel from '../fixtures/fake-model.json' with { type: 'json' };
import { fakeClient, httpClient } from './clients.ts';
import { agyClient, agyCollection } from './agy-client.ts';
import { claudeClient, claudeCollection } from './claude-client.ts';
import { estimateSubscriptionInputTokens } from './subscription.ts';
import { codexClient, codexCollection } from './codex-client.ts';
import { loadSuite, selectQuestions, suiteNameSchema, SuiteUnavailableError } from './data.ts';
import { describePlan, plan } from './plan.ts';
import { readSavedRun, run } from './runner.ts';
import { claudeReasoningEffortSchema, configSchema, DEFAULT_TERSET_FORMAT, FORMATS, isPairedAccuracySuite, modelSchema, selectedFormatsSchema, tersetFormatSchema, tersetRulesSchema } from './schema.ts';
import type { Budgets, ClaudeReasoningEffort } from './schema.ts';

const subscriptions = {
  codex: { name: 'Codex', api: 'openai', concurrency: 8, collection: codexCollection, client: codexClient },
  agy: { name: 'Antigravity', api: 'google', concurrency: 4, collection: agyCollection, client: agyClient },
  claude: { name: 'Claude', api: 'anthropic', concurrency: 4, collection: claudeCollection, client: claudeClient },
};

function integer(value: string | undefined, fallback: number, name: string, allowZero = true): number {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be an integer`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < (allowZero ? 0 : 1)) throw new Error(`${name} is outside the accepted range`);
  return number;
}

export async function main(args: string[], log: (text: string) => void = console.log,
  directory = fileURLToPath(new URL('../results/', import.meta.url))): Promise<void> {
  const { values } = parseArgs({ args, options: {
    'dry-run': { type: 'boolean' }, fake: { type: 'boolean' }, http: { type: 'boolean' }, codex: { type: 'boolean' },
    agy: { type: 'boolean' }, claude: { type: 'boolean' },
    config: { type: 'string' }, 'run-id': { type: 'string' }, limit: { type: 'string' },
    formats: { type: 'string' }, datasets: { type: 'string' }, suite: { type: 'string' }, 'terset-format': { type: 'string' },
    'terset-rules': { type: 'string' },
    'max-calls': { type: 'string' }, 'max-input-tokens': { type: 'string' },
    'max-output-tokens': { type: 'string' }, 'per-call-max-output-tokens': { type: 'string' },
    concurrency: { type: 'string' }, 'time-limit-seconds': { type: 'string' },
    'reasoning-effort': { type: 'string', multiple: true },
    help: { type: 'boolean' },
  } });
  if (values.help) {
    log('pnpm bench [--dry-run] [--fake | --http | --codex | --agy | --claude] [--config FILE] [--run-id ID] [--limit N]\n'
      + `  --suite ${suiteNameSchema.options.join('|')} --formats a,b,c --datasets a,b --terset-format ${tersetFormatSchema.options.join('|')}\n`
      + '  --terset-rules on|off (default on) controls the Terset prompt primer.\n'
      + '  --reasoning-effort low|medium|high (Claude mode only, default low).\n'
      + '  --max-calls N --max-input-tokens N --max-output-tokens N --per-call-max-output-tokens N\n'
      + '  --concurrency N (Codex default 8, Antigravity and Claude default 4, other modes default 1)\n'
      + '  --time-limit-seconds N stops subscription dispatch and saves in-flight results.\n'
      + 'Fake mode is the default. HTTP and subscription modes require explicit config and all four budget flags.');
    return;
  }
  const modes = (['fake', 'http', 'codex', 'agy', 'claude'] as const).filter(name => values[name]);
  if (modes.length > 1) throw new Error('Choose one benchmark mode');
  const mode = modes[0] ?? 'fake';
  const subscription = mode === 'http' || mode === 'fake' ? undefined : subscriptions[mode];
  const effortFlags = values['reasoning-effort'] ?? [];
  if (effortFlags.length > 0 && mode !== 'claude') {
    throw new Error('--reasoning-effort is supported only in claude mode');
  }
  if (effortFlags.length > 1) {
    throw new Error('Specify --reasoning-effort at most once');
  }
  const claudeEffort: ClaudeReasoningEffort = claudeReasoningEffortSchema.parse(effortFlags[0] ?? 'low');
  if (mode !== 'fake' && (!values.config || values['max-calls'] === undefined || values['max-input-tokens'] === undefined
    || values['max-output-tokens'] === undefined || values['per-call-max-output-tokens'] === undefined)) {
    throw new Error(`${mode} mode requires --config and all four explicit budget flags`);
  }
  // pnpm bench runs inside bench/. Accept the documented repo-relative path there too.
  const configPath = process.cwd() === dirname(dirname(fileURLToPath(import.meta.url)))
    ? values.config?.replace(/^(?:\.\/)?bench\//, '') : values.config;
  const config = configPath !== undefined
    ? configSchema.parse(JSON.parse(await readFile(configPath, 'utf8')) as unknown)
    : configSchema.parse({ models: [modelSchema.parse(fakeModel)] });
  if (mode === 'http' && config.models.some(model => model.api === 'google')) throw new Error('Google models require --agy');
  if (subscription && config.models.some(model => model.api !== subscription.api)) {
    throw new Error(`${subscription.name} mode requires ${subscription.api} models`);
  }
  const limit = values.limit === undefined ? undefined : integer(values.limit, 1, 'limit', false);
  const formats = values.formats === undefined ? FORMATS : selectedFormatsSchema.parse(values.formats.split(','));
  const suite = loadSuite(suiteNameSchema.parse(values.suite ?? 'toon'));
  const datasets = values.datasets?.split(',');
  const saved = values['run-id'] === undefined ? undefined : await readSavedRun(directory, values['run-id']);
  const requested = tersetFormatSchema.optional().parse(values['terset-format']);
  if (saved?.tersetFormat !== undefined && requested !== undefined && saved.tersetFormat !== requested) {
    throw new Error('Terset format differs from the saved run');
  }
  const tersetFormat = saved?.tersetFormat ?? requested ?? (saved ? '1.0' : DEFAULT_TERSET_FORMAT);
  const tersetRules = tersetRulesSchema.parse(values['terset-rules'] ?? 'on');
  if (saved && (saved.tersetRules ?? 'on') !== tersetRules) {
    throw new Error('Terset rules differ from the saved run');
  }
  if (saved && mode === 'claude' && saved.collection?.reasoningEffort !== undefined && saved.collection.reasoningEffort !== claudeEffort) {
    throw new Error('Reasoning effort differs from the saved run');
  }
  const tasks = plan(config.models, selectQuestions(limit, datasets, suite), formats, suite.datasets, tersetFormat, tersetRules);
  if (subscription) {
    for (const task of tasks) task.estimatedInputTokens = estimateSubscriptionInputTokens(task.prompt);
  }
  const defaultOutputCap = isPairedAccuracySuite(suite.name) ? 8192 : 128;
  const perCallMaxOutputTokens = integer(values['per-call-max-output-tokens'], defaultOutputCap, 'per-call max output tokens', false);
  const concurrency = integer(values.concurrency, subscription?.concurrency ?? 1, 'concurrency', false);
  const seconds = integer(values['time-limit-seconds'], 0, 'time limit', false);
  if (seconds && (!subscription || seconds > 2_147_483)) throw new Error('Invalid subscription time limit');
  log(describePlan(tasks, config.inputReservation, perCallMaxOutputTokens));
  if (subscription) log(`${subscription.name} counts the complete submitted text and reserves output tokens for budgeting.`);
  if (values['dry-run']) { log('Dry run: no calls made and no results written.'); return; }
  const budgets: Budgets = {
    maxCalls: integer(values['max-calls'], 10_000, 'max calls'),
    maxInputTokens: integer(values['max-input-tokens'], 1_000_000_000, 'max input tokens'),
    maxOutputTokens: integer(values['max-output-tokens'], 1_000_000, 'max output tokens'),
    perCallMaxOutputTokens,
  };
  const runId = values['run-id'] ?? `${mode}-${new Date().toISOString().replaceAll(/[^a-zA-Z0-9]/g, '')}`;
  const options = { runId, directory, tasks, mode, budgets, inputReservation: config.inputReservation,
    suite, tersetFormat, tersetRules, concurrency } satisfies Omit<Parameters<typeof run>[0], 'client'>;
  async function runSubscription(provider: typeof subscriptions[keyof typeof subscriptions]) {
    const collection = mode === 'claude' ? await claudeCollection(claudeEffort) : await provider.collection();
    const cwd = await mkdtemp(join(tmpdir(), `terset-${mode}-`));
    const pause = new AbortController();
    const stop = () => { pause.abort(); };
    const timer = seconds ? setTimeout(stop, seconds * 1000).unref() : undefined;
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    try {
      const client = mode === 'claude'
        ? claudeClient({ maxOutputTokens: perCallMaxOutputTokens, cwd, reasoningEffort: claudeEffort })
        : provider.client({ maxOutputTokens: perCallMaxOutputTokens, cwd });
      return await run({ ...options, collection, signal: pause.signal, client,
        onProgress: (recorded, planned) => {
          if (recorded % 30 === 0 || recorded === planned) log(`Checkpoint: ${recorded}/${planned} recorded.`);
        } });
    } finally {
      clearTimeout(timer);
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      await rm(cwd, { recursive: true, force: true });
    }
  }
  const answers = new Map(mode === 'fake' ? tasks.map(t => [t.prompt.user, t.question.groundTruth]) : []);
  const result = subscription ? await runSubscription(subscription)
    : await run({ ...options, client: mode === 'http' ? httpClient({ maxOutputTokens: perCallMaxOutputTokens })
      : fakeClient(prompt => answers.get(prompt.user) ?? 'FAKE', perCallMaxOutputTokens) });
  log(`${result.status}: ${result.rows.length}/${result.plannedCalls} recorded; reason: ${result.reason ?? 'none'}`);
  log(`Results: ${join(directory, `${runId}.json`)}\nSummary: ${join(directory, `${runId}.md`)}`);
  if (result.reason?.startsWith('request failed')) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    // Config and provider errors may contain user-controlled or secret text.
    // Never print raw exceptions or response bodies.
    console.error(error instanceof SuiteUnavailableError ? error.message
      : 'Benchmark failed. Check arguments, config, provider setup, and any saved partial report. Details withheld.');
    process.exitCode = 1;
  });
}
