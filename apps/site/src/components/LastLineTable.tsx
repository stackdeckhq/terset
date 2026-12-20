// Secondary final-line scoring table for /benchmark, covering every model and format.
import { LAST_LINE_HEAD, lastLineTableRows } from '../data/accuracy-last-line.ts';
import { shortModelName } from '../data/accuracy.ts';
import type { AccuracyFile } from '../data/accuracy-schema.ts';

export function LastLineTable({ file }: { readonly file: AccuracyFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Strict and final-line scoring table across all models and formats, scrolls sideways on small screens">
      <table className="bt">
        <caption className="sr">{`Strict versus final-line correct answers out of ${String(file.questions)} questions across every model and format`}</caption>
        <thead>
          <tr>
            {LAST_LINE_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lastLineTableRows(file, shortModelName).map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => (
                <td key={LAST_LINE_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
