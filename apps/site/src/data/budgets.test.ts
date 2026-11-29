import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BudgetsSection } from '../components/Budgets.tsx';
import { benchmarkMarkdown } from './benchmark-doc.ts';
import { BUDGETS_ACCURACY } from './budgets-accuracy.ts';
import { budgetsLinks, budgetsMarkdown, budgetsResultLines } from './budgets.ts';
import { BENCH_FILE, CLAUDE_FILE } from './numbers.ts';

describe('budgets benchmark', () => {
  it('publishes the budgets scores and both sets of answers in the Markdown route', () => {
    const markdown = benchmarkMarkdown(BENCH_FILE, CLAUDE_FILE);
    const section = markdown.split('## Production budgets\n')[1]?.split('\n## ')[0];
    expect(section).toBeDefined();
    expect(section).toContain('same accuracy within noise');
    expect(section).toContain('| Opus 5.5 | Terset 1.5 with rules | 178 of 180 | 700,379 | 7,853 | $2.9586 |');
    expect(section).toContain('| Sol 6.2 | Terset 1.5 without rules | 180 of 180 | 524,970 | 3,005 | $1.0800 |');
    expect(section).toContain('budgets-15-rules-8k.json');
    expect(section).toContain('budgets-15-norules-8k.json');
    for (const block of budgetsMarkdown(BUDGETS_ACCURACY).slice(1)) expect(section).toContain(block);
  });

  it('renders the same budgets result and links on the benchmark page', () => {
    const route = readFileSync(new URL('../routes/benchmark.tsx', import.meta.url), 'utf8');
    expect(route).toContain('<BudgetsSection file={BUDGETS_ACCURACY} />');
    const html = renderToStaticMarkup(createElement(BudgetsSection, { file: BUDGETS_ACCURACY }));
    expect(html).toContain('id="budgets"');
    for (const line of budgetsResultLines(BUDGETS_ACCURACY)) expect(html).toContain(line);
    for (const { href } of budgetsLinks(BUDGETS_ACCURACY)) expect(html).toContain(`href="${href}"`);
    expect(html).toContain('<td>178 of 180</td><td>700,379</td><td>7,853</td><td>$2.9586</td>');
    expect(html).not.toContain(String.fromCodePoint(0x2014));
  });
});
