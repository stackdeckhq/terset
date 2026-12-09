// The current-format gate fails on stale format data, on pages that show an older format as
// current, and on pages that hide their content in folds. It passes on the committed data.
import { describe, expect, it } from 'vitest';
import { DETAILS_MAX, committedDataInputs, staleDataProblems, stalePageProblems } from './check-current-format.ts';
import type { DataInputs } from './check-current-format.ts';
import type { BuiltPage } from './check-pages.ts';
import type { PagePath } from '../src/data/site.ts';

const CURRENT: DataInputs = {
  defaultFormat: '1.7',
  claude: { status: 'pending' },
  health: { tersetFormat: '1.7' },
  accuracy: [{ name: 'accuracy-results.json', tersetFormat: '1.6', live: false }],
};

function page(path: PagePath, main: string, outside = ''): BuiltPage {
  return { path, html: `<!DOCTYPE html><html><body><header>${outside}</header><main id="main">${main}</main></body></html>` };
}

describe('staleDataProblems', () => {
  it('passes when every live file uses the default format', () => {
    expect(staleDataProblems(CURRENT)).toEqual([]);
    expect(staleDataProblems({ ...CURRENT, claude: { status: 'ready', tersetFormat: '1.7', model: 'm', live: true } })).toEqual([]);
  });

  it('fails on Claude counts from Format 1.6, or with no format, only while a live page shows them', () => {
    expect(staleDataProblems({ ...CURRENT, claude: { status: 'ready', tersetFormat: '1.6', model: 'm', live: true } })).toEqual([
      'claude-counts.json: a live page shows counts in Format 1.6, not the default 1.7. Recount, or keep them off the pages',
    ]);
    expect(staleDataProblems({ ...CURRENT, claude: { status: 'ready', model: 'm', live: true } })).toHaveLength(1);
    expect(staleDataProblems({ ...CURRENT, claude: { status: 'ready', tersetFormat: '1.6', model: 'm', live: false } })).toEqual([]);
  });

  it('fails on a health series in Format 1.5', () => {
    expect(staleDataProblems({ ...CURRENT, health: { tersetFormat: '1.5' } })).toEqual(['health-data.json: uses Format 1.5, not the default 1.7']);
  });

  it('fails on an accuracy file in Format 1.6 only while a live page shows it', () => {
    const live = { ...CURRENT, accuracy: [{ name: 'accuracy-results.json', tersetFormat: '1.6', live: true }] };
    expect(staleDataProblems(live)).toEqual(['accuracy-results.json: a live page shows it, but it uses Format 1.6, not the default 1.7']);
  });

  it('passes on the committed site data', () => {
    expect(staleDataProblems(committedDataInputs([]))).toEqual([]);
  });
});

describe('stalePageProblems', () => {
  it('passes on a page that names only the default format', () => {
    expect(stalePageProblems([page('/benchmark', '<p>Terset 1.7 had 52.8% fewer tokens than compact JSON.</p>')], '1.7')).toEqual([]);
  });

  it('fails on an "Earlier runs" tag', () => {
    expect(stalePageProblems([page('/workload', '<h2>Results<span>Earlier runs, Terset 1.1</span></h2>')], '1.7')).toEqual([
      '/workload: shows "Earlier runs, Terset 1.", an older format on a live page',
    ]);
  });

  it('fails on a "new in 1.5" heading, even on /format', () => {
    expect(stalePageProblems([page('/format', '<h2>Child tables, new in 1.5</h2>')], '1.7')).toEqual(['/format: shows "new in 1.5", an older format framed as new']);
  });

  it('fails on results labeled with Terset 1.6 or Terset 1.5', () => {
    const problems = stalePageProblems(
      [page('/compare', '<p>These runs used Terset 1.6.</p>'), page('/', '<p>Counted offline, Terset 1.5 with its rules had fewer tokens.</p>')],
      '1.7',
    );
    expect(problems).toEqual(['/compare: shows "Terset 1.6", an older format on a live page', '/: shows "Terset 1.5", an older format on a live page']);
  });

  it('fails when an older format is called current or default', () => {
    expect(stalePageProblems([page('/docs', '<p>The current format is 1.6.</p>')], '1.7')).toEqual(['/docs: calls format 1.6 current or default']);
    expect(stalePageProblems([page('/agents', '<p>Format 1.5 is the default.</p>')], '1.7')).toEqual(['/agents: calls format 1.5 current or default']);
  });

  it('keeps the /format spec history and the /docs pin note', () => {
    const format = page('/format', '<h3>Child tables, format 1.5</h3><p>Terset 1.0 text still decodes.</p>');
    const docs = page('/docs', '<p>The encoder writes format version 1.7 by default. Text written in format 1.0 still decodes. For readers on 0.9.x decoders, pin format 1.6.</p>');
    expect(stalePageProblems([format, docs], '1.7')).toEqual([]);
  });

  it(`fails on more than ${String(DETAILS_MAX)} folds in main, and ignores the header menu`, () => {
    const folds = (count: number) => Array.from({ length: count }, (_, index) => `<details class="fold"><summary>Fold ${String(index)}</summary></details>`).join('');
    expect(stalePageProblems([page('/benchmark', folds(DETAILS_MAX), '<details class="menu"></details>')], '1.7')).toEqual([]);
    expect(stalePageProblems([page('/benchmark', folds(18))], '1.7')).toEqual([`/benchmark: has 18 <details> folds in <main>, at most ${String(DETAILS_MAX)}. Show the content, or cut it`]);
  });

  it('fails on a page with no main element', () => {
    expect(stalePageProblems([{ path: '/recipes', html: '<!DOCTYPE html><p>Hi</p>' }], '1.7')).toEqual(['/recipes: has no <main> element to check']);
  });
});
