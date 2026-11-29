import type { BudgetsAccuracyFile } from '../data/budgets-accuracy.ts';
import { BUDGETS_ANCHOR, BUDGETS_HEAD, BUDGETS_TITLE, budgetsIntro, budgetsLinks, budgetsMethod, budgetsResultLines, budgetsScoreRows } from '../data/budgets.ts';
import { Lines, Text } from './WorkloadParts.tsx';

export function BudgetsSection({ file }: { readonly file: BudgetsAccuracyFile }) {
  return (
    <section className="doc-section bench-sec" id={BUDGETS_ANCHOR} aria-labelledby="budgets-h">
      <h2 id="budgets-h">{BUDGETS_TITLE}</h2>
      <Text>
        {[...budgetsResultLines(file), ...budgetsIntro(file)].map((line) => <p key={line}>{line}</p>)}
      </Text>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Budget scores table">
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
      <h3>How it ran</h3>
      <Text>
        <Lines lines={budgetsMethod(file)} />
        <ul className="steps-list work-links">
          {budgetsLinks(file).map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}
        </ul>
      </Text>
    </section>
  );
}
