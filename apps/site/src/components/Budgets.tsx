// The production budgets result: the saving and the scores in two lines, the token totals
// as bars, a small score table, then the full table, the method and every answer in folds.
import type { CSSProperties } from 'react';
import type { BudgetsAccuracyFile } from '../data/budgets-accuracy.ts';
import {
  BUDGETS_ANCHOR, BUDGETS_HEAD, BUDGETS_TITLE, budgetsBarsNote, budgetsLinks, budgetsMethod, budgetsResultLines,
  budgetsScoreHead, budgetsScoreRows, budgetsScoreTable, budgetsTokenBars,
} from '../data/budgets.ts';
import { formatCount } from '../data/numbers.ts';
import { Fold } from './Fold.tsx';
import { Lines, Text } from './WorkloadParts.tsx';

export function BudgetsSection({ file }: { readonly file: BudgetsAccuracyFile }) {
  const scoreHead = budgetsScoreHead(file);
  return (
    <section className="doc-section bench-sec" id={BUDGETS_ANCHOR} aria-labelledby="budgets-h">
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
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Budget scores by model">
        <table className="bt bt-work">
          <caption className="sr">Correct answers by format and model</caption>
          <thead>
            <tr>{scoreHead.map((cell) => <th scope="col" key={cell}>{cell}</th>)}</tr>
          </thead>
          <tbody>
            {budgetsScoreTable(file).map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) => <td key={scoreHead[index]}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="folds">
        <Fold title="Tokens and cost by model" about="Correct answers, the tokens each model reported and the cost at list price.">
          <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Budget scores, tokens and cost">
            <table className="bt bt-work">
              <caption className="sr">Scores, tokens and total cost by model and format</caption>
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
        <Fold title="How it ran" about="The data, the questions, the scoring, and every answer on file.">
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
