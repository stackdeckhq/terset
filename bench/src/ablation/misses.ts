import { readFileSync } from 'node:fs';
import { resultSchema } from '../schema.ts';
import type { Row } from '../schema.ts';
import type { Candidate } from './candidates.ts';

const DAY = '2026-12-04';
const MODELS = { opus: 'claude-opus-5-5', sol: 'gpt-6.2-sol' } as const;
const EXPECTED = {
  opus: ['q48', 'q110', 'q112', 'q130', 'q169', 'q171'],
  sol: ['q110', 'q111', 'q112', 'q238'],
} as const;

const HYPOTHESES = {
  q48: { observation: 'Correct name embedded in explanation.', candidates: ['primer-short', 'primer-precise'] },
  q110: { observation: 'Fractional mean given where the reference uses a rounded integer.', candidates: ['primer-precise'] },
  q111: { observation: 'Counted 45 master rows; reference is 43. Test explicit trailing defaults.', candidates: ['visible-default-60', 'visible-default-100'] },
  q112: { observation: 'Counted 48 (Opus) or 47 (Sol) main rows; reference is 49. Test explicit trailing defaults.', candidates: ['visible-default-60', 'visible-default-100'] },
  q130: { observation: 'Timestamp prose precedes the correct status code, which is wrapped in Markdown.', candidates: ['primer-short', 'primer-precise'] },
  q169: { observation: 'Correct permission sum wrapped in explanation and Markdown.', candidates: ['primer-short', 'primer-precise'] },
  q171: { observation: 'Correct variant sum wrapped in explanation and Markdown.', candidates: ['primer-short', 'primer-precise'] },
  q238: { observation: 'Returned flattened error subfields instead of optional top-level error.', candidates: ['primer-precise'] },
} satisfies Record<string, { observation: string; candidates: Candidate[] }>;

interface Miss extends Row {
  observation: string;
  candidates: Candidate[];
}

export function loadMisses(): { misses: Miss[]; outputTokens: { model: string; terset: number; jsonCompact: number }[] } {
  const misses: Miss[] = [];
  const outputTokens: { model: string; terset: number; jsonCompact: number }[] = [];
  for (const name of ['opus', 'sol'] as const) {
    const source = new URL(`../../published/${DAY}/accuracy16-${name}-${DAY}.json`, import.meta.url);
    const result = resultSchema.parse(JSON.parse(readFileSync(source, 'utf8')) as unknown);
    const model = MODELS[name];
    const terset = result.rows.filter(row => row.format === 'terset');
    const json = result.rows.filter(row => row.format === 'json-compact');
    if (result.status !== 'complete' || result.suite !== 'toon' || result.tersetFormat !== '1.6'
      || terset.length !== 244 || json.length !== 244 || result.rows.some(row => row.model !== model)) {
      throw new Error(`Unexpected published accuracy run for ${model}`);
    }
    const actual = terset.filter(row => !row.correct);
    if (actual.map(row => row.questionId).sort().join() !== [...EXPECTED[name]].sort().join()) {
      throw new Error(`Published miss list changed for ${model}`);
    }
    for (const row of actual) {
      const hypothesis = Object.entries(HYPOTHESES).find(([id]) => id === row.questionId)?.[1];
      if (!hypothesis) throw new Error(`Missing candidate hypothesis for ${row.questionId}`);
      misses.push({ ...row, ...hypothesis });
    }
    const sum = (rows: Row[]) => rows.reduce((total, row) => total + row.outputTokens, 0);
    outputTokens.push({ model, terset: sum(terset), jsonCompact: sum(json) });
  }
  return { misses, outputTokens };
}
