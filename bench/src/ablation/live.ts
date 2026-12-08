import { isDeepStrictEqual } from 'node:util';
import type { JsonRoot } from '@stackdeck/terset';
import { fakeClient, httpClient } from '../clients.ts';
import { estimateInputTokens, makePrompt } from '../formats.ts';
import type { Prompt } from '../formats.ts';
import { reserveInput } from '../plan.ts';
import { budgetStop } from '../runner.ts';
import { budgetsSchema, inputReservationSchema, modelSchema, responseSchema } from '../schema.ts';
import type { Budgets, InputReservation, Model, Question, Response, Usage } from '../schema.ts';
import { score } from '../scoring.ts';
import { decodeCandidate, encodeCandidate } from './candidates.ts';
import type { Candidate } from './candidates.ts';
import { answerHint } from './primer.ts';
import type { Wire } from './tokens.ts';

export class LiveAblationError extends Error {
  readonly rows: readonly LiveRow[];
  readonly used: Usage;

  constructor(message: string, rows: readonly LiveRow[], used: Usage, options?: ErrorOptions) {
    super(message, options);
    this.name = 'LiveAblationError';
    this.rows = rows;
    this.used = used;
  }
}

export function makeAblationPrompt(question: Question, wire: Wire, candidate: Candidate): Prompt {
  const format = wire.wireFormat === 'json' ? 'json-compact' : 'terset';
  const rules = candidate === 'primer-precise' ? wire.rules + ' ' + answerHint(question) : wire.rules;
  return makePrompt(question, format, wire.text, rules);
}

type Transport =
  | { mode: 'fake'; answer?: Parameters<typeof fakeClient>[0] }
  | ({ mode: 'http' } & Omit<Parameters<typeof httpClient>[0], 'maxOutputTokens' | 'reportOutputLimit'>);

interface LiveOptions {
  model: Model;
  variants: readonly Candidate[];
  cases: readonly { data: JsonRoot; question: Question }[];
  budgets: Budgets;
  inputReservation?: InputReservation;
  transport: Transport;
}

interface LiveRow extends Response {
  candidate: Candidate;
  questionId: string;
  dataset: string;
  expected: string;
  correct: boolean;
  limitReached?: boolean;
}

function emptyUsage(): Usage {
  return { calls: 0, inputTokens: 0, outputTokens: 0 };
}

/** Prepare the full paired plan before any provider call. The offline CLI never calls this. */
export async function runLiveAblation(options: LiveOptions): Promise<{ rows: LiveRow[]; used: Usage }> {
  const budgets = budgetsSchema.parse(options.budgets);
  const model = modelSchema.parse(options.model);
  const reservation = inputReservationSchema.parse(options.inputReservation ?? {});
  if (options.variants.length < 2 || new Set(options.variants).size !== options.variants.length || !options.cases.length) {
    throw new Error('A live ablation needs at least two distinct variants and one question');
  }
  const projected = emptyUsage();
  const tasks = options.cases.flatMap(({ data, question }) => {
    const base = encodeCandidate(data, 'baseline');
    return options.variants.map(candidate => {
      const wire = encodeCandidate(data, candidate, base);
      if (!isDeepStrictEqual(decodeCandidate(wire.text, candidate), data)) {
        throw new Error(`Candidate ${candidate} failed lossless round-trip check before live run`);
      }
      const prompt = makeAblationPrompt(question, wire, candidate);
      const input = reserveInput(estimateInputTokens(prompt), reservation);
      const stop = budgetStop(projected, budgets, input);
      if (stop) throw new Error(`Live ablation plan exceeds ${stop}`);
      projected.calls++;
      projected.inputTokens += input;
      projected.outputTokens += budgets.perCallMaxOutputTokens;
      return { candidate, prompt, input, question };
    });
  });
  const transport = options.transport;
  const client = transport.mode === 'fake'
    ? fakeClient(transport.answer, budgets.perCallMaxOutputTokens)
    : httpClient({ ...transport, maxOutputTokens: budgets.perCallMaxOutputTokens, reportOutputLimit: true });

  const used = emptyUsage();
  const rows: LiveRow[] = [];
  for (const { candidate, prompt, input, question } of tasks) {
    try {
      const raw = await client.ask(model, prompt);
      const response = responseSchema.parse(raw);
      const overLimit = response.inputTokens > input || response.outputTokens > budgets.perCallMaxOutputTokens;
      used.calls++;
      used.inputTokens += response.inputTokens;
      used.outputTokens += response.outputTokens;
      if (overLimit) {
        throw new LiveAblationError('Reported model usage exceeds the per-call reservation', [...rows], { ...used });
      }
      rows.push({
        ...response, ...(raw.limitReached === undefined ? {} : { limitReached: raw.limitReached }),
        candidate, questionId: question.id, dataset: question.dataset, expected: question.groundTruth,
        correct: score(response.text, question),
      });
    } catch (error) {
      if (error instanceof LiveAblationError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      throw new LiveAblationError(`Live ablation call failed: ${message}`, [...rows], { ...used }, { cause: error });
    }
  }
  return { rows, used };
}
