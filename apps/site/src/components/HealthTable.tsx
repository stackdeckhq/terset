// The synthetic health time-series MCP payloads as one table: tokens per format
// for each frozen payload plus a totals row. Matches benchmark.md.
import { TOKENS_NOTE, TOON_BEST_NOTE } from '../data/bench.ts';
import { HEALTH_TABLE_HEAD, healthTableRows, healthTotalsRow } from '../data/health.ts';
import type { HealthData } from '../data/health-data-schema.ts';

export function HealthTable({ data }: { readonly data: HealthData }) {
  const totals = healthTotalsRow(data);
  const [totalLabel, ...totalCells] = totals;
  return (
    <>
      <p className="tbl-note">{`${TOKENS_NOTE} ${TOON_BEST_NOTE}`}</p>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Health time-series table, scrolls sideways on small screens">
        <table className="bt">
          <caption className="sr">{`${data.tokenizer} tokens for each frozen health time-series payload in Terset, compact JSON, pretty JSON and TOON best, with Terset's change against compact JSON and TOON`}</caption>
          <thead>
            <tr>
              {HEALTH_TABLE_HEAD.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {healthTableRows(data).map(([name, ...cells]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {cells.map((cell, index) => (
                  <td key={HEALTH_TABLE_HEAD[index + 1]}>{cell}</td>
                ))}
              </tr>
            ))}
            <tr className="tot">
              <th scope="row">{totalLabel}</th>
              {totalCells.map((cell, index) => (
                <td key={HEALTH_TABLE_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
