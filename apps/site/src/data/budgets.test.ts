import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BudgetsSection } from '../components/Budgets.tsx';
import { BUDGETS_ACCURACY } from './budgets-accuracy.ts';
import { budgetsHomeLine, budgetsLinks, budgetsMarkdown, budgetsResultLines, budgetsTokenBars } from './budgets.ts';
import { compareTokens, formatCount } from './numbers.ts';

describe('budgets benchmark', () => {
  it('gives the home page the scores first, then the tokens, from the budgets data', () => {
    const counts = BUDGETS_ACCURACY.offlineTokenTotals;
    expect(budgetsHomeLine(BUDGETS_ACCURACY)).toContain(compareTokens(counts['terset-rules'], counts.toon, 'TOON').replace('F', 'f'));
    expect(budgetsHomeLine(BUDGETS_ACCURACY)).toBe('On 6 invented budgets, every format scored 176 to 180 of 180 on both models. The gaps could be chance. Counted offline, Terset 1.5 with its rules had 27.3% fewer tokens than TOON.');
  });

  it('renders the budgets result and links in its section', () => {
    const html = renderToStaticMarkup(createElement(BudgetsSection, { file: BUDGETS_ACCURACY }));
    expect(html).toContain('id="budgets"');
    for (const line of budgetsResultLines(BUDGETS_ACCURACY)) expect(html).toContain(line);
    for (const { href } of budgetsLinks(BUDGETS_ACCURACY)) expect(html).toContain(`href="${href}"`);
    expect(html).toContain('<td>178 of 180</td><td>700,379</td><td>7,853</td><td>$2.9586</td>');
    expect(html).not.toContain(String.fromCodePoint(0x2014));
  });

  // The offline totals are counted with the open tokenizer. Only the runs' reported input tokens were sent.
  it('leads with the counted saving, the sent saving and the scores, worked out from the file', () => {
    const counts = BUDGETS_ACCURACY.offlineTokenTotals;
    const lower = (text: string): string => text.replace('F', 'f');
    const sent = BUDGETS_ACCURACY.models.map(({ scores }) => lower(compareTokens(scores['terset-rules'].inputTokens, scores.toon.inputTokens, 'TOON')));
    expect(budgetsResultLines(BUDGETS_ACCURACY)).toEqual([
      `Counted offline on 6 invented budgets, Terset 1.5 with its rules had ${lower(compareTokens(counts['terset-rules'], counts.toon, 'TOON'))} and ${lower(compareTokens(counts['terset-rules'], counts['json-compact'], 'compact JSON'))}.`,
      `Sent to the models, it had ${sent[0] ?? ''} on Opus 5.5 and ${sent[1] ?? ''} on Sol 6.2, by the input tokens each model reported.`,
      'Scores were 176 to 180 of 180, with rules and without. The gaps could be chance.',
    ]);
    expect(budgetsResultLines(BUDGETS_ACCURACY).slice(0, 2)).toEqual([
      'Counted offline on 6 invented budgets, Terset 1.5 with its rules had 27.3% fewer tokens than TOON and 37.6% fewer tokens than compact JSON.',
      'Sent to the models, it had 26.8% fewer tokens than TOON on Opus 5.5 and 28.1% fewer tokens than TOON on Sol 6.2, by the input tokens each model reported.',
    ]);
    for (const line of budgetsResultLines(BUDGETS_ACCURACY)) expect(line).not.toMatch(/\bsent \d/u);
  });

  it('shows both Terset counts first, then TOON and compact JSON, on the page and in the Markdown', () => {
    const bars = budgetsTokenBars(BUDGETS_ACCURACY);
    expect(bars.map(({ label, total }) => [label, total])).toEqual([
      ['Terset, rules', 17_131], ['Terset, no rules', 16_879], ['TOON best', 23_555], ['Compact JSON', 27_466],
    ]);
    expect(bars.filter(({ min }) => min).map(({ format }) => format)).toEqual(['terset-no-rules']);
    const html = renderToStaticMarkup(createElement(BudgetsSection, { file: BUDGETS_ACCURACY }));
    for (const { label, total } of bars) {
      expect(html).toContain(`<span class="cost-l">${label}</span>`);
      expect(html).toContain(`<b>${formatCount(total)}</b>`);
    }
    expect(html).toContain('<td>Terset 1.5 without rules</td><td>179 of 180</td>');
    const markdown = budgetsMarkdown(BUDGETS_ACCURACY).join('\n\n');
    expect(markdown).toContain('| Terset, no rules | 16,879 |');
    expect(markdown).toContain('| Opus 5.5 | Terset 1.5 without rules | 179 of 180 |');
  });

  it('marks the section as the first proof when asked', () => {
    const html = renderToStaticMarkup(createElement(BudgetsSection, { file: BUDGETS_ACCURACY, first: true }));
    expect(html).toContain('class="doc-section bench-sec proof-first" id="budgets"');
  });
});
