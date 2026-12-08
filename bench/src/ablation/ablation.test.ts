import { describe, expect, it } from 'vitest';
import { decodeCandidate, encodeCandidate, wireTokens } from './candidates.ts';
import { DATASETS } from '../data.ts';
import { PRIMERS } from '../formats.ts';
import { LiveAblationError, makeAblationPrompt, runLiveAblation } from './live.ts';
import { loadMisses } from './misses.ts';
import { modelSchema, questionSchema } from '../schema.ts';
import { variantRules } from './primer.ts';
import { encode, rulesFor } from '../../../packages/terset/src/index.ts';

describe('Format 1.7 ablation', () => {
  it('makes the observed trailing branch default visible and preserves literal and default branches', () => {
    const data = DATASETS.find(dataset => dataset.name === 'github')?.data;
    if (data === undefined) throw new Error('Missing GitHub fixture');
    const base = encodeCandidate(data, 'baseline');
    const candidate = encodeCandidate(data, 'visible-default-60');
    expect(base.text).toContain('\tdefaultBranch=main\n');
    expect(base.text.split('\n').some(line => line.endsWith('\tmain'))).toBe(false);
    expect(candidate.text.split('\n').filter(line => line.endsWith('\tmain'))).toHaveLength(49);
    expect(candidate.text.split('\n').filter(line => line.endsWith('\tmaster'))).toHaveLength(43);
    expect(decodeCandidate(candidate.text, 'visible-default-60')).toStrictEqual(data);
  });

  it('rejects byte-saving layouts that cost more after tokenizing their rules', () => {
    const data = DATASETS.find(dataset => dataset.name === 'nested-config')?.data;
    if (data === undefined) throw new Error('Missing config fixture');
    const base = encodeCandidate(data, 'baseline');
    const candidate = encodeCandidate(data, 'token-gate');
    expect(base.text).toContain('features{2}:');
    expect(candidate.text).not.toContain('features{2}:');
    expect(wireTokens(candidate)).toBeLessThan(wireTokens(base));
    expect(decodeCandidate(candidate.text, 'token-gate')).toStrictEqual(data);

    const arrayRoot = [{ a: 1, b: [1, 2] }, { c: 'x' }];
    const arrayWire = encodeCandidate(arrayRoot, 'token-gate');
    expect(arrayWire.wireFormat).toBe('json');
    expect(arrayWire.rules).toBe(PRIMERS['json-compact']);
    expect(decodeCandidate(arrayWire.text, 'token-gate')).toStrictEqual(arrayRoot);
    const arrayTable = [{ id: 1, name: 'alice' }, { id: 2, name: 'bob' }, { id: 3, name: 'cara' }, { id: 4, name: 'dan' }, { id: 5, name: 'eve' }];
    expect(decodeCandidate(encodeCandidate(arrayTable, 'token-gate').text, 'token-gate')).toStrictEqual(arrayTable);
  });

  it('frames inline containers and keeps bare strings distinct from JSON literals', () => {
    const data = [2, 'alpha', true, null, { name: 'beta', kind: 'true', text: 'x,y', code: '01', list: ['@{}', ''] }];
    const candidate = encodeCandidate(data, 'inline-bare');
    expect(candidate.text).toContain('name:beta,kind:"true",text:"x,y",code:"01"');
    expect(decodeCandidate(candidate.text, 'inline-bare')).toStrictEqual(data);
    expect(() => decodeCandidate(candidate.text.replace('name:', '"name":'), 'inline-bare')).toThrow(/Noncanonical/);
    const collisions = { label: '@[alpha]', literal: '@@{x:y}', nested: { a: 'yes', 'a:b': 'x' } };
    expect(decodeCandidate(encodeCandidate(collisions, 'inline-bare').text, 'inline-bare')).toStrictEqual(collisions);
  });

  it('preserves ordinary JSON keys that have special meaning on JavaScript objects', () => {
    const data = [{ ['__proto__']: 'present', constructor: 'field', prototype: 'field', name: 'sample' }];
    const candidate = encodeCandidate(data, 'inline-bare');
    expect(candidate.text).toContain('__proto__:present');
    expect(decodeCandidate(candidate.text, 'inline-bare')).toStrictEqual(data);
  });

  it('packs nonsequential ISO timestamp columns while preserving offset and fractional spelling', () => {
    const data = Array.from({ length: 90 }, (_, i) => ({
      date: `2026-11-${String(1 + i % 29).padStart(2, '0')}`,
      timestamp: `2026-11-20T03:${String(i % 60).padStart(2, '0')}:00.${String((i * i) % 9999).padStart(4, '0')}+05:30`,
      literal: i % 2 === 0 ? '003000' : '000003',
    }));
    const base = encodeCandidate(data, 'baseline');
    const candidate = encodeCandidate(data, 'iso-pack');
    expect(candidate.text).toContain('@iso:');
    expect(wireTokens(candidate)).toBeLessThan(wireTokens(base));
    expect(decodeCandidate(candidate.text, 'iso-pack')).toStrictEqual(data);
  });

  it('compresses repeated segments across columns and escapes literal dictionary markers', () => {
    const data = Array.from({ length: 120 }, (_, i) => ({
      from: `src/${i % 2 ? 'products/platform/services/fault-tolerance' : 'assets/reference/groups/interoperation'}/feature-${i % 23}`,
      to: `lib/${i % 3 ? 'assets/reference/groups/interoperation' : 'products/platform/services/fault-tolerance'}/route-${i % 19}`,
      text: i === 0 ? '^0 ^^ @dict' : `distinct-${(i * 71) % 359}`,
    }));
    const candidate = encodeCandidate(data, 'dictionary');
    expect(candidate.text).toMatch(/^@dict\t/u);
    expect(wireTokens(candidate)).toBeLessThan(wireTokens(encodeCandidate(data, 'baseline')));
    expect(decodeCandidate(candidate.text, 'dictionary')).toStrictEqual(data);
  });

  it('references an earlier raw cell in the same row and distinguishes literal references', () => {
    const data = Array.from({ length: 48 }, (_, i) => {
      const content = i % 2 === 0
        ? `Unique cell with several words and region code ${i * 139} north`
        : `Records from all selected stores with area code ${i * 139} southeast`;
      return { source: content, target: content, literal: i === 0 ? '^1' : `x-${i * 89}` };
    });
    const candidate = encodeCandidate(data, 'column-ref');
    expect(candidate.text).toContain('\t@ref\n');
    expect(candidate.text).toContain('\t^1\t^^1');
    expect(wireTokens(candidate)).toBeLessThan(wireTokens(encodeCandidate(data, 'baseline')));
    expect(decodeCandidate(candidate.text, 'column-ref')).toStrictEqual(data);
    expect(() => decodeCandidate(candidate.text.replace('\t^1\t', '\t^3\t'), 'column-ref')).toThrow();
  });

  it('finds the ten published misses and retains both models on shared misses', () => {
    const { misses, outputTokens } = loadMisses();
    expect(misses).toHaveLength(10);
    expect(misses.map(miss => miss.questionId).sort()).toEqual([
      'q110', 'q110', 'q111', 'q112', 'q112', 'q130', 'q169', 'q171', 'q238', 'q48',
    ]);
    expect(misses.filter(miss => miss.questionId === 'q112').map(miss => miss.candidates)).toEqual([
      ['visible-default-60', 'visible-default-100'], ['visible-default-60', 'visible-default-100'],
    ]);
    expect(outputTokens[0]).toMatchObject({ model: 'claude-opus-5-5', terset: 60_318 });
  });

  it('compares variant prompts over the fake client with explicit budget preflight', async () => {
    const question = questionSchema.parse({
      id: 'average', dataset: 'fixture', type: 'aggregate', prompt: 'What is the average score?',
      groundTruth: '49', answerType: 'integer',
    });
    const model = modelSchema.parse({
      id: 'fake', api: 'openai', price: {
        inputPerMillion: 0, outputPerMillion: 0, sourceUrl: 'https://example.com', dateRead: '2026-12-08',
      },
    });
    const data = { scores: [48, 49, 49] };
    const variants = ['baseline', 'primer-precise'] as const;
    expect(makeAblationPrompt(question, encodeCandidate(data, 'primer-precise'), 'primer-precise').system)
      .toContain('Round a fractional result to the nearest whole number');
    const budgets = { maxCalls: 2, maxInputTokens: 5000, maxOutputTokens: 16, perCallMaxOutputTokens: 8 };
    const seen: string[] = [];
    const options = {
      model, variants, cases: [{ question, data }], budgets,
      transport: {
        mode: 'fake' as const,
        answer: (prompt: { system: string }) => {
          seen.push(prompt.system);
          return prompt.system.includes('nearest whole number') ? '49' : '48.67';
        },
      },
    };
    await expect(runLiveAblation({ ...options, budgets: { ...budgets, maxCalls: 1 } })).rejects.toThrow(/max calls/u);
    expect(seen).toHaveLength(0);
    const result = await runLiveAblation(options);
    expect(result.rows.map(row => [row.candidate, row.correct])).toEqual([['baseline', false], ['primer-precise', true]]);
    expect(result.used).toMatchObject({ calls: 2, outputTokens: 4 });

    let attempt = 0;
    let caught: unknown;
    try {
      await runLiveAblation({
        ...options,
        transport: {
          mode: 'fake',
          answer: () => {
            attempt++;
            if (attempt === 2) throw new Error('Simulated transport failure');
            return '49';
          },
        },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(LiveAblationError);
    if (caught instanceof LiveAblationError) {
      expect(caught.rows).toHaveLength(1);
      expect(caught.used.calls).toBe(1);
      expect(caught.used.inputTokens).toBeGreaterThan(0);
    }
  });
});

describe('Format 1.7 primer variants', () => {
  it('keeps inline bare-string and scalar-type instructions for 1.7 rules', () => {
    const mixed = [true, false, null, 42, ...Array.from({ length: 40 }, (_, i) => `word${i}`)];
    const rules = rulesFor(encode(mixed, { format: '1.7' }));
    expect(rules).toContain('Unquoted words');
    expect(rules).toContain('true, false, null and numbers');
    for (const choice of ['primer-short', 'primer-precise'] as const) {
      const variant = variantRules(rules, choice);
      expect(variant).toContain('bare words are strings');
      expect(variant).toContain('true, false, null and numbers');
    }
  });
});
