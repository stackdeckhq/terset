// The production budgets result: the saving and the scores in two lines, the token totals
// as bars, then the full table, the method and every answer in folds.
import type { CSSProperties } from 'react';
import type { BudgetsAccuracyFile } from '../data/budgets-accuracy.ts';
import {
  BUDGETS_ANCHOR, BUDGETS_HEAD, BUDGETS_TITLE, budgetsBarsNote, budgetsLinks, budgetsMethod, budgetsResultLines,
  budgetsScoreRows, budgetsTokenBars,
} from '../data/budgets.ts';
import { formatCount } from '../data/numbers.ts';
import { Fold } from './Fold.tsx';
import { Lines, Text } from './WorkloadParts.tsx';

interface BudgetsSectionProps {
  readonly file: BudgetsAccuracyFile;
  /** True when the section opens the page, so it drops the top margin. */
  readonly first?: boolean;
}

export function BudgetsSection({ file, first = false }: BudgetsSectionProps) {
  return (
    <section className={first ? 'doc-section bench-sec proof-first' : 'doc-section bench-sec'} id={BUDGETS_ANCHOR} aria-labelledby="budgets-h">
      <h2 id="budgets-h">{BUDGETS_TITLE}</h2>
      <Text>
        {budgetsResultLines(file).map((line) => <p key={line}>{line}</p>)}
      </Text>
      <figure className="cost" aria-labelledby="budgets-bars-h">
        <h3 id="budgets-bars-h" className="cost-h">Offline tokens, all budgets</h3>
        <ul className="cost-bars">
          {budgetsTokenBars(file).map((bar) => (
            <li key={bar.format} className={['cost-bar', bar.terset ? 'terset' : '', bar.min ? 'min' : ''].filter(Boolean).join(' ')}>
              <span className="cost-l">{bar.label}</span>
              <span className="cost-t" aria-hidden="true">
                <i style={{ '--f': bar.fraction.toFixed(4) } as CSSProperties} />
              </span>
              <span className="cost-v">
                <b>{formatCount(bar.total)}</b>
              </span>
            </li>
          ))}
        </ul>
        <figcaption className="tbl-note">{budgetsBarsNote(file)}</figcaption>
      </figure>
      <div className="folds">
        <Fold title="Scores, tokens and cost by model" about="Answers, tokens and cost.">
          <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Budget scores, tokens and cost">
            <table className="bt bt-work">
              <caption className="sr">Budget scores, tokens and cost</caption>
              <thead>
                <tr>{BUDGETS_HEAD.map((cell) => <th scope="col" key={cell}>{cell}</th>)}</tr>
              </thead>
              <tbody>
                {budgetsScoreRows(file).map((row) => (
                  <tr key={`${row[0] ?? ''} ${row[1] ?? ''}`}>
                    {row.map((cell, index) => <td key={BUDGETS_HEAD[index]}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Fold>
        <Fold title="How it ran" about="Method and every answer.">
          <Text>
            <Lines lines={budgetsMethod(file)} />
            <ul className="steps-list work-links">
              {budgetsLinks(file).map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}
            </ul>
          </Text>
        </Fold>
      </div>
    </section>
  );
}
