import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSuite } from './data.ts';
import { pairedAccuracy } from './report.ts';
import { FORMATS, resultSchema } from './schema.ts';
import type { Format, Question, Result, Row } from './schema.ts';
import { score } from './scoring.ts';

export const PUBLISHED_17_RUNS = [
  { label: 'Sol', path: 'published/2026-12-09/accuracy17-sol-2026-12-09.json' },
  { label: 'Helium', path: 'published/2026-12-20/accuracy17-helium-2026-12-20.json' },
  { label: 'Opus', path: 'published/2026-12-20/accuracy17-opus-medium-2026-12-20.json' },
  { label: 'Sonnet', path: 'published/2026-12-20/accuracy17-sonnet-medium-2026-12-20.json' },
  { label: 'Haiku', path: 'published/2026-12-20/accuracy17-haiku-medium-2026-12-20.json' },
  { label: 'Terra', path: 'published/2026-12-20/accuracy17-terra-2026-12-20.json' },
  { label: 'Luna', path: 'published/2026-12-20/accuracy17-luna-2026-12-20.json' },
] as const;

/** Extract the final non-empty line, stripping outer Markdown bold, backticks and quotes. */
export function extractLastLine(text: string): string {
  const lines = text.split(/\r?\n/u).map(line => line.trim()).filter(Boolean);
  const last = lines.at(-1) ?? '';
  return last.replace(/^[*`"]+|[*`"]+$/gu, '').trim();
}

/** Score an answer under strict OR normalized final non-empty line matching. */
export function scoreLastLine(row: Pick<Row, 'correct' | 'text'>, question: Question): boolean {
  return row.correct || score(extractLastLine(row.text), question);
}

export interface FormatAudit {
  readonly format: Format;
  readonly strictCorrect: number;
  readonly lastLineCorrect: number;
  readonly rescued: number;
  readonly total: number;
}

export interface PairedAudit {
  readonly tersetOnly: number;
  readonly compactOnly: number;
  readonly total: number;
  readonly pValue: number;
}

export interface ModelAudit {
  readonly label: string;
  readonly model: string;
  readonly formats: readonly FormatAudit[];
  readonly strictPaired: PairedAudit;
  readonly lastLinePaired: PairedAudit;
}

function pairedScore(rows: readonly Row[], ok: (row: Row) => boolean): PairedAudit {
  const byQuestion = new Map<string, Partial<Record<Format, boolean>>>();
  for (const row of rows) {
    if (row.format !== 'terset' && row.format !== 'json-compact') continue;
    const entry = byQuestion.get(row.questionId) ?? {};
    entry[row.format] = ok(row);
    byQuestion.set(row.questionId, entry);
  }
  let tersetOnly = 0;
  let compactOnly = 0;
  let total = 0;
  for (const entry of byQuestion.values()) {
    if (entry.terset === undefined || entry['json-compact'] === undefined) continue;
    total++;
    if (entry.terset && !entry['json-compact']) tersetOnly++;
    if (!entry.terset && entry['json-compact']) compactOnly++;
  }
  const { pValue } = pairedAccuracy(tersetOnly, compactOnly, total);
  return { tersetOnly, compactOnly, total, pValue };
}

export function auditRun(label: string, result: Result, questions: readonly Question[]): ModelAudit {
  const byId = new Map(questions.map(question => [question.id, question]));
  const lastLineOk = (row: Row): boolean => {
    const question = byId.get(row.questionId);
    if (!question) throw new Error(`Unknown question ${row.questionId}`);
    return scoreLastLine(row, question);
  };
  const formats: FormatAudit[] = FORMATS.map(format => {
    const rows = result.rows.filter(row => row.format === format);
    const strictCorrect = rows.filter(row => row.correct).length;
    const lastLineCorrect = rows.filter(lastLineOk).length;
    return { format, strictCorrect, lastLineCorrect, rescued: lastLineCorrect - strictCorrect, total: rows.length };
  });
  const model = result.rows[0]?.model ?? label;
  return {
    label,
    model,
    formats,
    strictPaired: pairedScore(result.rows, row => row.correct),
    lastLinePaired: pairedScore(result.rows, lastLineOk),
  };
}

export function auditPublishedRuns(benchDir = fileURLToPath(new URL('../', import.meta.url))): ModelAudit[] {
  const suite = loadSuite('toon');
  return PUBLISHED_17_RUNS.map(({ label, path }) => {
    const parsed = resultSchema.parse(JSON.parse(readFileSync(new URL(path, `file://${benchDir}/`), 'utf8')) as unknown);
    return auditRun(label, parsed, suite.questions);
  });
}

function formatP(value: number): string {
  const rounded = Number(value.toPrecision(12));
  return rounded === 1 ? '1' : rounded.toFixed(4);
}

export function formatAuditTable(audits: readonly ModelAudit[]): string {
  const lines = [
    '| Model | Format | Strict | Last-line | Rescued | Paired vs Compact (strict) | Paired vs Compact (last-line) |',
    '| --- | --- | ---: | ---: | ---: | --- | --- |',
  ];
  for (const audit of audits) {
    for (const fmt of audit.formats) {
      const strictP = fmt.format === 'terset'
        ? `${audit.strictPaired.tersetOnly} vs ${audit.strictPaired.compactOnly} (p=${formatP(audit.strictPaired.pValue)})` : '';
      const lastP = fmt.format === 'terset'
        ? `${audit.lastLinePaired.tersetOnly} vs ${audit.lastLinePaired.compactOnly} (p=${formatP(audit.lastLinePaired.pValue)})` : '';
      lines.push(`| ${audit.label} | ${fmt.format} | ${fmt.strictCorrect}/${fmt.total} | ${fmt.lastLineCorrect}/${fmt.total} | +${fmt.rescued} | ${strictP} | ${lastP} |`);
    }
  }
  return lines.join('\n');
}

if (import.meta.main) {
  console.log(formatAuditTable(auditPublishedRuns()));
}
