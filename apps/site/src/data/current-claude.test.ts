// Claude counts reach a page, README or generated file only when they use the default format.
// Every reader (numbers.ts, docs-readme.ts, build-llms.ts) goes through currentClaude.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import claudeRaw from './claude-counts.json' with { type: 'json' };
import type { ClaudeCounts } from './claude-counts-schema.ts';
import { currentClaude } from './counters.ts';
import { DEFAULT_FORMAT } from './versions.ts';

const FILE = claudeRaw as ClaudeCounts;
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('currentClaude', () => {
  it('keeps counts made with the default format', () => {
    if (FILE.status !== 'ready') return;
    const current = { ...FILE, tersetFormat: DEFAULT_FORMAT };
    expect(currentClaude(current)).toBe(current);
  });

  it('drops counts made with an older format', () => {
    if (FILE.status !== 'ready') return;
    expect(currentClaude({ ...FILE, tersetFormat: '1.6' })).toEqual({ status: 'pending' });
  });

  it('passes a pending file through', () => {
    expect(currentClaude({ status: 'pending' })).toEqual({ status: 'pending' });
  });

  it('keeps older Claude counts out of the generated benchmark.md and the scripts that write it', () => {
    if (FILE.status === 'ready' && FILE.tersetFormat !== DEFAULT_FORMAT) {
      expect(read('../generated/benchmark.md')).not.toContain(FILE.model);
    }
    expect(read('../../scripts/build-llms.ts')).toContain('benchmarkMarkdown(bench, currentClaude(claude))');
    expect(read('./docs-readme.ts')).toContain('currentClaude(');
    expect(read('./numbers.ts')).toContain('currentClaude(CLAUDE_FILE)');
  });
});
