// The mixed-rows section of /benchmark: an invented deploy log where a few rows lack fields, in
// compact JSON, TOON, Terset 1.2 and Terset 1.3. It takes the data as a prop, so a test can render
// it from a changed copy and prove that every number comes from the data. Cells and lines are
// built in data/mixed-rows.ts.
import type { MixedRowsAccuracyFile } from '../data/mixed-rows-accuracy.ts';
import {
  MIXED_ROWS_HEAD,
  MIXED_ROWS_TABLE_NOTE,
  MIXED_ROWS_TITLE,
  mixedRowsIntro,
  mixedRowsLinks,
  mixedRowsMethod,
  mixedRowsResultLines,
  mixedRowsScoreRows,
} from '../data/mixed-rows.ts';
import { Fold } from './Fold.tsx';
import { Lines, Text } from './WorkloadParts.tsx';

/** The id of the section, for links from elsewhere on the site. */
export const MIXED_ROWS_ANCHOR = 'mixed-rows';

type Row = readonly string[];

/** Consecutive rows that share their first cell, the model, so each model heads its own group. */
function byModel(rows: readonly Row[]): readonly { readonly model: string; readonly rows: readonly Row[] }[] {
  const groups: { model: string; rows: Row[] }[] = [];
  for (const row of rows) {
    const [model = ''] = row;
    const last = groups.at(-1);
    if (last?.model === model) last.rows.push(row);
    else groups.push({ model, rows: [row] });
  }
  return groups;
}

function ScoreTable({ file }: { readonly file: MixedRowsAccuracyFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Deploy log scores table, scrolls sideways on small screens">
      <table className="bt bt-work">
        <caption className="sr">
          {'For each model on the deploy log: correct answers, input tokens, cost per correct answer and its change against compact JSON, in compact JSON, TOON, Terset 1.2 and Terset 1.3'}
        </caption>
        <thead>
          <tr>
            {MIXED_ROWS_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        {byModel(mixedRowsScoreRows(file)).map((group) => (
          <tbody key={group.model}>
            {group.rows.map(([, format = '', ...cells], index) => (
              <tr key={format}>
                {index === 0 ? (
                  <th scope="rowgroup" rowSpan={group.rows.length} className="grp-l">
                    {group.model}
                  </th>
                ) : null}
                <th scope="row" className="fmt">
                  {format}
                </th>
                {cells.map((cell, cellIndex) => (
                  <td key={MIXED_ROWS_HEAD[cellIndex + 2]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function MixedRowsSection({ file }: { readonly file: MixedRowsAccuracyFile }) {
  return (
    <section className="doc-section bench-sec" id={MIXED_ROWS_ANCHOR} aria-labelledby="mixed-rows-h">
      <h2 id="mixed-rows-h">{MIXED_ROWS_TITLE}</h2>
      <Text>
        {mixedRowsResultLines(file).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {mixedRowsIntro(file).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Text>
      <ScoreTable file={file} />
      <p className="tbl-note">{MIXED_ROWS_TABLE_NOTE}</p>
      <div className="folds">
        <Fold title="How the deploy log ran" about="How the formats were paired, priced and tested, and every answer on file.">
          <Text>
            <Lines lines={mixedRowsMethod(file)} />
            <ul className="steps-list work-links">
              {mixedRowsLinks(file).map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </Text>
        </Fold>
      </div>
    </section>
  );
}
