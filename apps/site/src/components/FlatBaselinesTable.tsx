// Flat-table CSV and Markdown baseline table for /benchmark, Terset first.
import { FLAT_BASELINES_HEAD, flatBaselinesRows } from '../data/flat-baselines.ts';
import type { FlatBaselinesFile } from '../data/flat-baselines-schema.ts';

export function FlatBaselinesTable({ file }: { readonly file: FlatBaselinesFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Flat-table CSV and Markdown baseline table, scrolls sideways on small screens">
      <table className="bt">
        <caption className="sr">{`${file.model.name} on ${String(file.questions)} flat-table questions across Terset ${file.tersetFormat}, RFC 4180 CSV, TOON, Markdown table, compact JSON and pretty JSON`}</caption>
        <thead>
          <tr>
            {FLAT_BASELINES_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {flatBaselinesRows(file).map(([name, ...cells]) => (
            <tr key={name} className={name === 'Terset' ? 'is-terset' : undefined}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => (
                <td key={FLAT_BASELINES_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
