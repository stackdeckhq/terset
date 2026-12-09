// The Health MCP accuracy run as one compact table: one row per format, Terset first.
// Matches the table in benchmark.md.
import { HEALTH_ACCURACY_TABLE_HEAD, healthAccuracyRows } from '../data/health-accuracy.ts';
import type { HealthAccuracyFile } from '../data/health-accuracy-schema.ts';

export function HealthAccuracyTable({ file }: { readonly file: HealthAccuracyFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Health accuracy table, scrolls sideways on small screens">
      <table className="bt">
        <caption className="sr">{`${file.model.name} answers on the ${String(file.questions)} frozen health questions in Terset ${file.tersetFormat}, compact JSON and TOON: correct answers, 95% interval, input tokens, cost and how much less Terset cost`}</caption>
        <thead>
          <tr>
            {HEALTH_ACCURACY_TABLE_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {healthAccuracyRows(file).map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => (
                <td key={HEALTH_ACCURACY_TABLE_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
