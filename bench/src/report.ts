import { isPairedAccuracySuite } from './schema.ts';
import type { Result, Row } from './schema.ts';
import type { Task } from './plan.ts';
import { wilson } from './scoring.ts';

export function summarize(rows: readonly Pick<Row, 'correct' | 'inputTokens' | 'outputTokens'>[]): {
  correct: number; total: number; accuracy: number | null; wilson95: ReturnType<typeof wilson>; inputTokens: number; outputTokens: number;
} {
  const correct = rows.filter(r => r.correct).length;
  return { correct, total: rows.length, accuracy: rows.length ? correct / rows.length : null,
    wilson95: wilson(correct, rows.length), inputTokens: rows.reduce((n, r) => n + r.inputTokens, 0), outputTokens: rows.reduce((n, r) => n + r.outputTokens, 0) };
}

interface CostMetrics {
  inputCost: number; outputCost: number; totalCost: number; savingVsCompactJson: number | null;
}
type SummaryTask = Pick<Task, 'model' | 'format' | 'question'>;
type SummaryMetrics = ReturnType<typeof summarize> & CostMetrics & { droppedIncompleteQuestions: number };
export interface DatasetSummary {
  model: string; format: string; dataset: string; metrics: SummaryMetrics;
}
export interface QuestionTypeSummary {
  model: string; format: string; questionType: string; metrics: SummaryMetrics;
}
type ComparisonRow<Format extends string> = Pick<Row, 'model' | 'dataset' | 'questionId' | 'correct'> & { format: Format };

function questionKey(row: Pick<Row, 'model' | 'dataset' | 'questionId'>): string {
  return JSON.stringify([row.model, row.dataset, row.questionId]);
}

function completeQuestions<Format extends string, Answer extends ComparisonRow<Format>>(
  rows: readonly Answer[], formats: readonly Format[],
): Map<string, Map<Format, Answer>> {
  const coverage = new Map<string, Map<Format, Answer>>();
  for (const row of rows) {
    const id = questionKey(row);
    const answers = coverage.get(id) ?? new Map<Format, Answer>();
    answers.set(row.format, row);
    coverage.set(id, answers);
  }
  return new Map([...coverage].filter(([, answers]) => formats.every(format => answers.has(format))));
}

function groupedSummaries(
  rows: readonly Row[], tasks: readonly SummaryTask[],
  taskLabels: (task: SummaryTask) => readonly string[], rowLabels: (row: Row) => readonly string[],
): { model: string; format: string; label: string; metrics: SummaryMetrics }[] {
  const complete = completeQuestions(rows, [...new Set(tasks.map(task => task.format))]);
  const groups = new Map<string, { model: string; format: string; label: string; rows: Row[] }>();
  const prices = new Map(tasks.map(task => [task.model.id, task.model.price]));
  const incomplete = new Map<string, Set<string>>();
  for (const task of tasks) {
    for (const label of taskLabels(task)) {
      const key = JSON.stringify([task.model.id, task.format, label]);
      if (!groups.has(key)) groups.set(key, { model: task.model.id, format: task.format, label, rows: [] });
    }
  }
  for (const row of rows) {
    const id = questionKey(row);
    for (const label of rowLabels(row)) {
      if (!complete.has(id)) {
        const key = JSON.stringify([row.model, label]);
        const dropped = incomplete.get(key) ?? new Set<string>();
        dropped.add(id);
        incomplete.set(key, dropped);
        continue;
      }
      const key = JSON.stringify([row.model, row.format, label]);
      const group = groups.get(key) ?? { model: row.model, format: row.format, label, rows: [] };
      group.rows.push(row);
      groups.set(key, group);
    }
  }
  const priced = [...groups.values()].map(({ rows: groupedRows, ...labels }) => {
    const price = prices.get(labels.model);
    if (!price) throw new Error('Missing model price');
    const metrics = summarize(groupedRows);
    const droppedIncompleteQuestions = incomplete.get(JSON.stringify([labels.model, labels.label]))?.size ?? 0;
    const inputCost = metrics.inputTokens * price.inputPerMillion / 1_000_000;
    const outputCost = metrics.outputTokens * price.outputPerMillion / 1_000_000;
    return { ...labels, metrics: { ...metrics, droppedIncompleteQuestions, inputCost, outputCost, totalCost: inputCost + outputCost } };
  });
  return priced.map(group => {
    const baseline = priced.find(g => g.model === group.model && g.label === group.label && g.format === 'json-compact');
    return { ...group, metrics: { ...group.metrics,
      savingVsCompactJson: baseline ? baseline.metrics.totalCost - group.metrics.totalCost : null } };
  });
}

export function summaries(rows: readonly Row[], tasks: readonly SummaryTask[]): DatasetSummary[] {
  return groupedSummaries(rows, tasks, task => ['ALL', task.question.dataset], row => ['ALL', row.dataset])
    .map(({ model, format, label: dataset, metrics }) => ({ model, format, dataset, metrics }));
}

export function questionTypeSummaries(rows: readonly Row[], tasks: readonly SummaryTask[]): QuestionTypeSummary[] {
  const types = new Map(tasks.map(({ model, question }) => [
    questionKey({ model: model.id, dataset: question.dataset, questionId: question.id }), question.type,
  ]));
  return groupedSummaries(rows, tasks, task => [task.question.type], row => {
    const type = types.get(questionKey(row));
    if (type === undefined) throw new Error('Missing question type for result row');
    return [type];
  }).map(({ model, format, label: questionType, metrics }) => ({ model, format, questionType, metrics }));
}

function binomialLowerTail(cutoff: number, total: number, probability: number): number {
  if (cutoff >= total || probability === 0) return 1;
  if (probability === 1) return 0;
  if (cutoff > total / 2) return 1 - binomialLowerTail(total - cutoff - 1, total, 1 - probability);
  const logSuccess = Math.log(probability);
  const logFailure = Math.log1p(-probability);
  let logChoose = 0;
  let tail = 0;
  for (let count = 0; count <= cutoff; count++) {
    tail += Math.exp(logChoose + count * logSuccess + (total - count) * logFailure);
    if (count < cutoff) logChoose += Math.log((total - count) / (count + 1));
  }
  return Math.min(1, tail);
}

function discordanceBounds(count: number, total: number): { lower: number; upper: number } {
  // Invert the binomial tail for a two-sided 97.5% exact interval.
  const tail = 0.0125;
  const upperBound = (successes: number): number => {
    if (successes === total) return 1;
    if (successes === 0) return 1 - tail ** (1 / total);
    let lower = 0;
    let upper = 1;
    for (let i = 0; i < 52; i++) {
      const middle = (lower + upper) / 2;
      if (binomialLowerTail(successes, total, middle) > tail) lower = middle;
      else upper = middle;
    }
    return upper;
  };
  return { lower: 1 - upperBound(total - count), upper: upperBound(count) };
}

export function pairedAccuracy(tersetOnly: number, otherOnly: number, total: number): {
  gap: number | null; interval95: { lower: number; upper: number } | null; pValue: number;
} {
  const discordant = tersetOnly + otherOnly;
  if (![tersetOnly, otherOnly, total].every(value => Number.isSafeInteger(value) && value >= 0) || discordant > total) {
    throw new Error('Invalid paired score counts');
  }
  if (total === 0) return { gap: null, interval95: null, pValue: 1 };
  const pValue = Math.min(1, 2 * binomialLowerTail(Math.min(tersetOnly, otherOnly), discordant, 0.5));
  const first = discordanceBounds(tersetOnly, total);
  const second = discordanceBounds(otherOnly, total);
  // The gap is the difference of the two discordance rates. The two bounds
  // cover jointly with at least 95% confidence by the union bound.
  return { gap: (tersetOnly - otherOnly) / total, pValue,
    interval95: { lower: first.lower - second.upper, upper: first.upper - second.lower } };
}

const percent = (value: number): string => `${(value * 100).toFixed(2)}%`;
const dollars = (value: number): string => `${value < 0 ? '-' : ''}$${Math.abs(value).toFixed(6)}`;
const cell = (value: string): string => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const points = (value: number): string => (value * 100).toFixed(2);

function summaryTable(group: 'Dataset' | 'Question type', rows: readonly {
  model: string; format: string; label: string; metrics: SummaryMetrics;
}[]): string[] {
  const showDropped = group === 'Question type';
  const lines = [
    `| Model | Format | ${group} | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) |${showDropped ? ' Dropped incomplete questions |' : ''} Saving vs compact JSON (USD) |`,
    `| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |${showDropped ? ' ---: |' : ''} ---: |`,
  ];
  for (const { model, format, label, metrics: m } of rows) {
    const interval = m.wilson95 ? `${percent(m.wilson95.lower)} to ${percent(m.wilson95.upper)}` : 'N/A';
    lines.push(`| ${cell(model)} | ${format} | ${cell(label)} | ${m.correct} | ${m.total} | ${m.accuracy === null ? 'N/A' : percent(m.accuracy)} | ${interval} | ${m.inputTokens} | ${m.outputTokens} | ${dollars(m.inputCost)} | ${dollars(m.outputCost)} | ${dollars(m.totalCost)} |${showDropped ? ` ${m.droppedIncompleteQuestions} |` : ''} ${m.savingVsCompactJson === null ? '' : dollars(m.savingVsCompactJson)} |`);
  }
  return lines;
}

export function pairedComparisons<Format extends string>(
  rows: readonly ComparisonRow<Format | 'terset'>[], models: readonly string[], formats: readonly (Format | 'terset')[],
) {
  const others = formats.filter((format): format is Exclude<Format, 'terset'> => format !== 'terset');
  if (!formats.includes('terset') || others.length === 0) return [];
  const complete = [...completeQuestions(rows, formats).values()];
  return models.flatMap(model => {
    const matched = complete.filter(question => question.get('terset')?.model === model);
    return others.map(comparisonFormat => {
      let tersetOnly = 0;
      let otherOnly = 0;
      for (const question of matched) {
        const terset = question.get('terset')?.correct;
        const other = question.get(comparisonFormat)?.correct;
        if (terset === true && other === false) tersetOnly++;
        if (terset === false && other === true) otherOnly++;
      }
      const total = matched.length;
      return { model, comparisonFormat, total, tersetOnly, otherOnly, ...pairedAccuracy(tersetOnly, otherOnly, total) };
    });
  });
}

function pairedMarkdown(rows: Row[], tasks: Task[]): string[] {
  const formats = [...new Set(tasks.map(task => task.format))];
  const models = [...new Set(tasks.map(task => task.model.id))];
  if (!formats.includes('terset') || formats.length < 2) return [];
  const lines = ['', '## Paired accuracy', '',
    'The gap is Terset accuracy minus the comparison format accuracy. The 95% paired interval uses conservative exact bounds.',
    'McNemar p-values are exact and two-sided. Questions share datasets, so use these results descriptively.', '',
    '| Model | Comparison format | Paired questions | Only Terset correct | Only comparison correct | Gap (pp) | Paired 95% CI (pp) | McNemar p |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |'];
  for (const { model, comparisonFormat, total, tersetOnly, otherOnly, gap, interval95, pValue } of pairedComparisons(rows, models, formats)) {
    const interval = interval95 ? `${points(interval95.lower)} to ${points(interval95.upper)}` : 'N/A';
    const p = gap === null ? 'N/A' : pValue === 1 ? '1' : pValue.toPrecision(3);
    lines.push(`| ${cell(model)} | ${comparisonFormat} | ${total} | ${tersetOnly} | ${otherOnly} | ${gap === null ? 'N/A' : points(gap)} | ${interval} | ${p} |`);
  }
  return lines;
}

export function markdown(result: Result, tasks: Task[]): string {
  const summary = summaries(result.rows, tasks);
  const metadata = result.collection;
  const providers = {
    'codex-cli-subscription': { name: 'Codex', subscription: 'ChatGPT' },
    'agy-cli-subscription': { name: 'Antigravity', subscription: 'Antigravity' },
    'claude-cli-subscription': { name: 'Claude Code', subscription: 'Claude' },
  };
  const provider = metadata && providers[metadata.transport];
  const collection = metadata && provider ? [
    `Answers were collected using the ${provider.subscription} subscription through ${provider.name} CLI ${metadata.version} with ${metadata.reasoningEffort} reasoning effort.`,
    `Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. ${provider.name} harness context is excluded.`,
    `Output tokens come from ${provider.name} turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.`,
    `Tool invocations in accepted turns: ${result.rows.reduce((sum, row) => sum + (row.toolInvocations ?? 0), 0)}. ${metadata.toolPolicy === 'tools-disabled' ? 'Tools are disabled.' : 'Turns with tool activity or unknown events are rejected.'}`,
    `Failed calls: ${result.failures.filter(attempt => attempt.status === 'failed').length}. Unresolved reservations: ${result.failures.filter(attempt => attempt.status === 'reserved').length}.`,
    ...[...new Map(tasks.map(task => [task.model.id, task.model])).values()].map(({ id, price }) =>
      price.inputPerMillion === 0 && price.outputPerMillion === 0
        ? `${cell(id)} has a configured marginal cost of $0 for this run. [API pricing](${price.sourceUrl})`
        : `${cell(id)} list prices are $${price.inputPerMillion} per million input tokens and $${price.outputPerMillion} per million output tokens as of ${price.dateRead}. [Pricing](${price.sourceUrl})`),
    'USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.',
  ] : [];
  const lines = [`# Accuracy benchmark: ${result.runId}`, '',
    `Status: ${result.status}. Mode: ${result.mode}. Recorded ${result.rows.length}/${result.plannedCalls} calls.`,
    ...(result.tersetFormat === undefined ? [] : [`Terset format: ${result.tersetFormat}.`]),
    ...(result.tersetRules === undefined ? [] : [`Terset rules: ${result.tersetRules}.`]),
    result.mode === 'fake' ? 'Fake responses exercise the harness. These are not model measurements.' : 'Results are published as measured.',
    `Stop reason: ${result.reason ?? 'none'}.`, '',
    ...(collection.length ? [...collection, ''] : []),
    `Input reservation exceeded: ${result.rows.filter(row => row.reservedInputTokens !== undefined && row.inputTokens > row.reservedInputTokens).length} calls.`, '',
    'Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.',
    ...[...new Map(summary.filter(group => group.dataset === 'ALL').map(group => [group.model, group])).values()]
      .map(group => `Dropped incomplete questions: ${group.metrics.droppedIncompleteQuestions} (model ${cell(group.model)}).`), '',
    ...(metadata ? [] : ['API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.', '']),
    'Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.', '',
    ...summaryTable('Dataset', summary.map(({ dataset, ...entry }) => ({ ...entry, label: dataset }))),
    '', '## Accuracy by question type', '',
    'Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.', '',
    ...summaryTable('Question type', questionTypeSummaries(result.rows, tasks)
      .map(({ questionType, ...entry }) => ({ ...entry, label: questionType })))];
  if (isPairedAccuracySuite(result.suite)) lines.push(...pairedMarkdown(result.rows, tasks));
  return `${lines.join('\n')}\n`;
}
