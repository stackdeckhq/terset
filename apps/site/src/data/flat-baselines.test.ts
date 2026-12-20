// Verifies the flat-table CSV and Markdown baseline data, copy, rendering, validation, and sync with published runs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FlatBaselinesTable } from '../components/FlatBaselinesTable.tsx';
import { FLAT_BASELINES_OUTPUT, FLAT_BASELINES_SOURCES, buildFlatBaselines, flatBaselinesText } from '../../scripts/accuracy-flat-baselines.ts';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { FLAT_BASELINES, FLAT_BASELINES_HEAD, FLAT_BASELINES_TITLE, flatBaselinesIntro, flatBaselinesLines, flatBaselinesRows } from './flat-baselines.ts';
import { FlatBaselinesFileSchema } from './flat-baselines-schema.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';

const REPO = fileURLToPath(new URL('../../../../', import.meta.url));
const readRun = (path: string): Record<string, unknown> => JSON.parse(readFileSync(`${REPO}${path}`, 'utf8')) as Record<string, unknown>;

describe('flat-table CSV and Markdown baselines', () => {
  it('matches the recomputed published runs byte for byte', () => {
    expect(readFileSync(FLAT_BASELINES_OUTPUT, 'utf8')).toBe(flatBaselinesText());
  });

  it('covers all 104 flat-table questions across 6 formats and discloses spaced Markdown pipes', () => {
    expect(FLAT_BASELINES.questions).toBe(104);
    expect(FLAT_BASELINES.datasets).toEqual(['tabular', 'analytics', 'github']);
    expect(FLAT_BASELINES_HEAD.at(-1)).toBe('Terset uses fewer input tokens by');
    const rows = flatBaselinesRows(FLAT_BASELINES);
    expect(rows.map((row) => row[0])).toEqual(['Terset', 'RFC 4180 CSV', 'TOON', 'Markdown table', 'Compact JSON', 'Pretty JSON']);
    expect(rows[0]).toEqual(['Terset', '102 of 104', '98.1%', '93.3% to 99.5%', '321,532', '84,827', '-']);
    expect(rows[1]).toEqual(['RFC 4180 CSV', '101 of 104', '97.1%', '91.9% to 99.0%', '437,335', '89,084', '26.5%']);
    expect(rows[3]).toEqual(['Markdown table', '103 of 104', '99.0%', '94.8% to 99.8%', '502,773', '90,033', '36.0%']);
    const lines = flatBaselinesLines(FLAT_BASELINES).join(' ');
    expect(lines).toContain('26.5% fewer o200k_base input tokens than RFC 4180 CSV');
    expect(lines).toContain('36.0% fewer than Markdown tables');
    expect(lines).toContain('conventional spaced pipe style');
    expect(flatBaselinesIntro(FLAT_BASELINES)).toContain('three selected flat data sets');
    expect(flatBaselinesIntro(FLAT_BASELINES)).toContain('structural-validation');
    expect([flatBaselinesIntro(FLAT_BASELINES), lines].join(' ')).not.toMatch(/[\u2013\u2014]/u);
  });

  it('renders cleanly in React and appears in benchmark.md with full call accounting', () => {
    const html = renderToStaticMarkup(createElement(FlatBaselinesTable, { file: FLAT_BASELINES }));
    expect(html).toContain('RFC 4180 CSV');
    expect(html).toContain('Markdown table');
    expect(html).toContain('26.5%');
    const md = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);
    expect(md).toContain(`### ${FLAT_BASELINES_TITLE}`);
    expect(md).toContain('accuracy17-helium-csv-md-2026-12-20');
    expect(md).toContain('208 answered calls (7,040 answered calls total across all 8 runs) and reuses 416 rows');
  });

  it('rejects foreign row models, mismatched hashes or tokenizer, missing effort, unresolved failures, substituted questions, and duplicate paired formats', () => {
    const main = readRun(FLAT_BASELINES_SOURCES.main);
    const csvMd = readRun(FLAT_BASELINES_SOURCES.csvMd);

    const foreignRow = structuredClone(csvMd);
    const firstRow = (foreignRow['rows'] as { model: string }[])[0];
    if (!firstRow) throw new Error('missing row');
    firstRow.model = 'gpt-6.2-sol';
    expect(() => buildFlatBaselines(main, foreignRow)).toThrow(/belong to gemini-helium/u);

    const badHash = structuredClone(csvMd);
    (badHash['dataHashes'] as Record<string, string>)['questions.json'] = 'bad';
    expect(() => buildFlatBaselines(main, badHash)).toThrow(/data hashes/u);

    const badTok = structuredClone(csvMd);
    badTok['tokenizer'] = 'cl100k_base';
    expect(() => buildFlatBaselines(main, badTok)).toThrow(/tokenizer/u);

    const noEffort = structuredClone(csvMd);
    delete (noEffort['collection'] as Record<string, unknown>)['reasoningEffort'];
    expect(() => buildFlatBaselines(main, noEffort)).toThrow(/reasoningEffort/u);

    const unresolvedFailure = structuredClone(csvMd);
    (unresolvedFailure['failures'] as unknown[]).push({
      model: 'gemini-helium', format: 'csv', dataset: 'tabular', questionId: 'q999', status: 'failed',
    });
    expect(() => buildFlatBaselines(main, unresolvedFailure)).toThrow(/unresolved failure/u);

    const substitutedMain = structuredClone(main);
    const substitutedCsvMd = structuredClone(csvMd);
    for (const run of [substitutedMain, substitutedCsvMd]) {
      for (const row of run['rows'] as { dataset: string; questionId: string }[]) {
        if (row.dataset === 'tabular' && row.questionId === 'q1') row.questionId = 'q2';
      }
    }
    expect(() => buildFlatBaselines(substitutedMain, substitutedCsvMd)).toThrow(/Duplicate question keys/u);

    const extraDataset = structuredClone(csvMd);
    const extraRows = extraDataset['rows'] as Record<string, unknown>[];
    extraRows.push(
      { model: 'gemini-helium', format: 'csv', dataset: 'nested', questionId: 'q36', correct: true, inputTokens: 100, outputTokens: 10, toolInvocations: 0 },
      { model: 'gemini-helium', format: 'markdown-table', dataset: 'nested', questionId: 'q36', correct: true, inputTokens: 100, outputTokens: 10, toolInvocations: 0 },
    );
    extraDataset['plannedCalls'] = extraRows.length;
    expect(() => buildFlatBaselines(main, extraDataset)).toThrow(/outside the three selected flat datasets/u);

    const dupPaired = structuredClone(FLAT_BASELINES);
    const secondPair = (dupPaired.paired as { comparisonFormat: string }[])[1];
    if (!secondPair) throw new Error('missing pair');
    secondPair.comparisonFormat = 'csv';
    expect(() => FlatBaselinesFileSchema.parse(dupPaired)).toThrow(/csv and markdown-table once each/u);
  });
});
