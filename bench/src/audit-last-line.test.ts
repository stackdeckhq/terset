import { describe, expect, it } from 'vitest';
import { auditPublishedRuns, auditRun, extractLastLine, formatAuditTable } from './audit-last-line.ts';
import type { Question, Result } from './schema.ts';

describe('extractLastLine', () => {
  it('strips surrounding Markdown bold, backticks and quotes from the last non-empty line', () => {
    expect(extractLastLine('Step 1: check row 11.\n\n**4**\n')).toBe('4');
    expect(extractLastLine('Timestamp digits: 28033157405.\n`/api/payments`')).toBe('/api/payments');
    expect(extractLastLine('"/api/products"')).toBe('/api/products');
    expect(extractLastLine('')).toBe('');
  });
});

describe('auditRun', () => {
  it('applies the exact same last-line rule to every format and updates paired McNemar', () => {
    const questions: Question[] = [
      { id: 'q1', prompt: 'p1', groundTruth: '/api/payments', type: 'field-retrieval', dataset: 'event-logs', answerType: 'string' },
      { id: 'q2', prompt: 'p2', groundTruth: '10', type: 'filtering', dataset: 'nested', answerType: 'integer' },
    ];
    const baseRow = { inputTokens: 10, outputTokens: 2, model: 'test-model' };
    const result: Result = {
      version: 1, runId: 'test', fingerprint: 'fp', mode: 'fake', status: 'complete', reason: null,
      plannedCalls: 8,
      budgets: { maxCalls: 8, maxInputTokens: 1000, maxOutputTokens: 1000, perCallMaxOutputTokens: 128 },
      budgetUsed: { calls: 8, inputTokens: 80, outputTokens: 16 },
      failures: [],
      rows: [
        { ...baseRow, format: 'terset', dataset: 'event-logs', questionId: 'q1', expected: '/api/payments', text: 'Work: row 3.\n\n/api/payments', correct: false },
        { ...baseRow, format: 'json-compact', dataset: 'event-logs', questionId: 'q1', expected: '/api/payments', text: '/api/payments', correct: true },
        { ...baseRow, format: 'json-pretty', dataset: 'event-logs', questionId: 'q1', expected: '/api/payments', text: '/api/payments', correct: true },
        { ...baseRow, format: 'toon', dataset: 'event-logs', questionId: 'q1', expected: '/api/payments', text: '/api/payments', correct: true },
        { ...baseRow, format: 'terset', dataset: 'nested', questionId: 'q2', expected: '10', text: '10', correct: true },
        { ...baseRow, format: 'json-compact', dataset: 'nested', questionId: 'q2', expected: '10', text: 'Count: 10.\n\n**10**', correct: false },
        { ...baseRow, format: 'json-pretty', dataset: 'nested', questionId: 'q2', expected: '10', text: '9', correct: false },
        { ...baseRow, format: 'toon', dataset: 'nested', questionId: 'q2', expected: '10', text: '10', correct: true },
      ],
    };
    const audit = auditRun('Test', result, questions);
    const terset = audit.formats.find(f => f.format === 'terset');
    const compact = audit.formats.find(f => f.format === 'json-compact');
    expect(terset).toMatchObject({ strictCorrect: 1, lastLineCorrect: 2, rescued: 1, total: 2 });
    expect(compact).toMatchObject({ strictCorrect: 1, lastLineCorrect: 2, rescued: 1, total: 2 });
    expect(audit.strictPaired).toMatchObject({ tersetOnly: 1, compactOnly: 1, total: 2, pValue: 1 });
    expect(audit.lastLinePaired).toMatchObject({ tersetOnly: 0, compactOnly: 0, total: 2, pValue: 1 });
  });

  it('reproduces the published 7-model strict vs last-line scores', () => {
    const audits = auditPublishedRuns();
    expect(audits).toHaveLength(7);
    const opus = audits.find(a => a.label === 'Opus');
    const terra = audits.find(a => a.label === 'Terra');
    expect(opus?.formats.find(f => f.format === 'terset')).toMatchObject({ strictCorrect: 217, lastLineCorrect: 241, rescued: 24 });
    expect(opus?.formats.find(f => f.format === 'json-compact')).toMatchObject({ strictCorrect: 236, lastLineCorrect: 239, rescued: 3 });
    expect(terra?.formats.find(f => f.format === 'terset')).toMatchObject({ strictCorrect: 225, lastLineCorrect: 225, rescued: 0 });
    expect(formatAuditTable(audits)).toContain('| Opus | terset | 217/244 | 241/244 | +24 |');
  });
});
