// The real-data section reads the committed counts and shows every loss as measured.
import { describe, expect, it } from 'vitest';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';
import { REAL, REAL_TABLE_HEAD, realChange, realLines, realMethod, realTableRows, toonGapLine } from './real.ts';
import type { RealData } from './real-data-schema.ts';
import { TUNING_DETAIL } from './tuning.ts';

const ONE = (terset: number, json: number, toon: number): RealData => ({
  tokenizer: 'o200k_base',
  toonVersion: '4.4.0',
  files: [{ name: 'One file', path: 'bench/data/real/one.json', source: 'https://example.com/one.json', fetched: '2026-11-17', sha256: '0'.repeat(64), bytes: 10, json, jsonPretty: json + 10, toon, toonDefault: toon, terset, tersetByFormat: { '1.1': terset, '1.2': terset } }],
});

describe('the home line on the gap to TOON', () => {
  const cases = BENCH_FILE.status === 'ready' ? BENCH_FILE.cases : [];

  it('names the uneven, line-item and real cases from the committed counts', () => {
    expect(toonGapLine(cases, REAL)).toBe('The gap is widest where records are uneven or nested. Terset used 39.4% fewer tokens than TOON on UI text with uneven rows, 52.7% fewer on orders with line items and 61.3% fewer on the real USGS earthquake file.');
  });

  it('throws when a named case is no longer among the widest gaps, or the real file no longer beats the total', () => {
    const shrunk = cases.map((row) => (row.name === 'Orders with line items' ? { ...row, terset: row.toon - 1 } : row));
    expect(() => toonGapLine(shrunk, REAL)).toThrow(/three widest gaps/u);
    const file = REAL.files.find((item) => item.name === 'USGS earthquakes, one day');
    if (file === undefined) throw new Error('the committed real data should hold the USGS file');
    expect(() => toonGapLine(cases, { ...REAL, files: [{ ...file, terset: file.toon }] })).toThrow(/wider gap/u);
  });
});

describe('real data section', () => {
  it('gives one row per file, Terset first, in the head order', () => {
    expect(REAL_TABLE_HEAD).toEqual(['File', 'Terset', 'Compact JSON', 'Pretty JSON', 'TOON best', 'Terset vs compact JSON', 'Terset vs TOON']);
    expect(realTableRows(REAL).map((row) => row[0])).toEqual(REAL.files.map((file) => file.name));
    expect(realTableRows(ONE(90, 100, 80))).toEqual([['One file', '90', '100', '110', '80', '−10.0%', '+12.5%']]);
  });

  it('shows a loss too small to round as tokens, never as no change', () => {
    expect(realChange(34_068, 34_067)).toBe('+1 token');
    expect(realChange(34_065, 34_067)).toBe('−2 tokens');
    expect(realChange(100, 100)).toBe('0.0%');
    expect(realLines(ONE(34_068, 34_067, 30_000))).toEqual(['One file: Terset has 1 more token than compact JSON and 13.6% more tokens than TOON.']);
    expect(realLines(ONE(90, 100, 90))).toEqual(['One file: Terset has 10.0% fewer tokens than compact JSON and as many tokens as TOON.']);
  });

  it('says where the data comes from, when it was frozen and how it is counted', () => {
    const method = realMethod(REAL);
    expect(method).toContain('2026-11-17');
    expect(method).toContain('offline counts use Terset 1.6');
    expect(method).toContain('`bench/data/real/README.md`');
    expect(method).toContain('rulesFor(text)');
  });

  it('puts the section in benchmark.md, and the tuning note points back at it without a date', () => {
    const text = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);
    expect(text).toContain(`## Real data, ${REAL.tokenizer}`);
    expect(text).toContain(`| ${REAL_TABLE_HEAD.join(' | ')} |`);
    for (const line of realLines(REAL)) expect(text).toContain(line);
    expect(text.indexOf('## Real data')).toBeLessThan(text.indexOf(TUNING_DETAIL));
    expect(TUNING_DETAIL).toContain('Real data');
    expect(TUNING_DETAIL).not.toContain('real-world data are in progress');
  });
});
