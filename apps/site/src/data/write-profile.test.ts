import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WriteProfileSection } from '../components/WriteProfile.tsx';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';
import {
  WRITE_PROFILE_HEAD,
  writeProfileLimits,
  writeProfileLinks,
  writeProfileMarkdown,
  writeProfileReadmeLine,
  writeProfileResultLines,
  writeProfileRows,
} from './write-profile.ts';
import { WRITE_PROFILE_RUN } from './write-profile-run.ts';

const REPO = new URL('../../../../', import.meta.url);
const EM_DASH = String.fromCodePoint(0x2014);

describe('write profile benchmark text', () => {
  it('says what was tested, the exact scores and the savings against JSON and TOON', () => {
    expect(writeProfileResultLines(WRITE_PROFILE_RUN)).toEqual([
      'Claude Opus 5.5 and GPT 6.2 Sol each wrote the same 60 sets of invented records three ways: as JSON, as TOON and with the write profile.',
      'Every form got all 60 of 60 exactly right on both models.',
      'The write profile used 47.2% fewer output tokens than JSON and 37.7% fewer than TOON on Claude Opus 5.5.',
      'On GPT 6.2 Sol it used 46.5% and 37.5% fewer.',
    ]);
  });

  it('shows the output tokens per model with the savings', () => {
    expect(WRITE_PROFILE_HEAD).toEqual(['Model', 'JSON answers', 'TOON answers', 'Write profile answers', 'Fewer than JSON', 'Fewer than TOON']);
    expect(writeProfileRows(WRITE_PROFILE_RUN)).toEqual([
      ['Claude Opus 5.5', '82,559', '69,982', '43,579', '47.2% fewer', '37.7% fewer'],
      ['GPT 6.2 Sol', '57,547', '49,281', '30,784', '46.5% fewer', '37.5% fewer'],
    ]);
  });

  it('states the limits from the run data', () => {
    expect(writeProfileLimits(WRITE_PROFILE_RUN)).toEqual([
      'This is one run.',
      'The records are synthetic. There are six record shapes and 5 to 100 records per set.',
      'Records are flat or have one level of nesting, such as `address.city`. Lists inside records, keyed maps and deeper nesting were not tested.',
    ]);
  });

  it('links the published run files and the frozen tasks', () => {
    expect(writeProfileLinks(WRITE_PROFILE_RUN).map(({ href }) => href)).toEqual([
      'https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-12-01/output3-2026-12-01.json',
      'https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-12-01/output3-2026-12-01.md',
      'https://github.com/stackdeckhq/terset/tree/main/bench/data/output-3',
      'https://github.com/stackdeckhq/terset/blob/main/bench/data/output-3/README.md',
    ]);
  });

  it('refuses the text when a form misses a task or the write profile is not the smallest', () => {
    const missed = structuredClone(WRITE_PROFILE_RUN);
    const opus = missed.models[0];
    if (opus === undefined) throw new Error('No model');
    opus.scores.toon.exact = 59;
    expect(() => writeProfileResultLines(missed)).toThrow(/missed a task/u);
    expect(() => writeProfileReadmeLine(missed)).toThrow(/missed a task/u);
    const larger = structuredClone(WRITE_PROFILE_RUN);
    const sol = larger.models[1];
    if (sol === undefined) throw new Error('No model');
    sol.scores.profile.outputTokens = sol.scores.toon.outputTokens;
    expect(() => writeProfileRows(larger)).toThrow(/to be under/u);
  });

  it('keeps the README line the READMEs carry', () => {
    const line = writeProfileReadmeLine(WRITE_PROFILE_RUN);
    expect(line).toBe('On 2026-12-01, Claude Opus 5.5 and GPT 6.2 Sol each wrote 60 sets of invented records as JSON, TOON and the write profile. Every format got all 60 exactly right on both models. The write profile used 47.2% fewer output tokens than JSON and 37.7% fewer than TOON on Claude Opus 5.5, and 46.5% and 37.5% fewer on GPT 6.2 Sol. This is one run on synthetic records, with six record shapes and 5 to 100 records per set.');
    for (const path of ['packages/terset/README.md', 'packages/terset-py/README.md']) {
      expect(readFileSync(new URL(path, REPO), 'utf8'), path).toContain(`**Measured.** ${line}`);
    }
  });

  it('renders the same figures and links on the benchmark page', () => {
    const route = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');
    expect(route).toContain('<WriteProfileSection file={WRITE_PROFILE_RUN} />');
    const html = renderToStaticMarkup(createElement(WriteProfileSection, { file: WRITE_PROFILE_RUN }));
    expect(html).toContain('id="writing"');
    expect(html).toContain('<h2 id="writing-h">Writing records</h2>');
    for (const line of writeProfileResultLines(WRITE_PROFILE_RUN)) expect(html).toContain(line);
    expect(html).toContain('<th scope="row">Claude Opus 5.5</th><td>82,559</td><td>69,982</td><td>43,579</td><td>47.2% fewer</td><td>37.7% fewer</td>');
    expect(html).toContain('<th scope="row">GPT 6.2 Sol</th><td>57,547</td><td>49,281</td><td>30,784</td><td>46.5% fewer</td><td>37.5% fewer</td>');
    expect(html).toContain('<code>address.city</code>');
    for (const { href } of writeProfileLinks(WRITE_PROFILE_RUN)) expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain(EM_DASH);
  });

  it('puts the section in benchmark.md before the method', () => {
    const text = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);
    for (const block of writeProfileMarkdown(WRITE_PROFILE_RUN)) expect(text).toContain(block);
    expect(text).toContain('| Claude Opus 5.5 | 82,559 | 69,982 | 43,579 | 47.2% fewer | 37.7% fewer |');
    expect(text.indexOf('## Writing records')).toBeGreaterThan(0);
    expect(text.indexOf('## Writing records')).toBeLessThan(text.indexOf('## Method'));
    expect(writeProfileMarkdown(WRITE_PROFILE_RUN).join('\n')).not.toContain(EM_DASH);
  });

  it('names the published run in the bench README, and no sentence says it is unpublished', () => {
    const readme = readFileSync(new URL('bench/README.md', REPO), 'utf8');
    expect(readme).toContain(`[${WRITE_PROFILE_RUN.runOn}](published/${WRITE_PROFILE_RUN.runOn})`);
    expect(readme).toContain(WRITE_PROFILE_RUN.runId);
    expect(readme).not.toMatch(/not in\s+`?bench\/published/u);
  });
});
