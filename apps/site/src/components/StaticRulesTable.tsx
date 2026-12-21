// Break-even of one cached staticRules() block against compact JSON, per sample case. The same rows as benchmark.md.
import { STATIC_RULES_HEAD, staticRulesRows } from '../data/static-rules.ts';
import type { StaticRulesFile } from '../data/static-rules-schema.ts';

export function StaticRulesTable({ file }: { readonly file: StaticRulesFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="staticRules() break-even table, scrolls sideways on small screens">
      <table className="bt">
        <caption className="sr">{`${file.tokenizer} tokens per result for compact JSON, Terset data and rulesFor(), with the result where the default staticRules() breaks even and comes out ahead`}</caption>
        <thead>
          <tr>
            {STATIC_RULES_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {staticRulesRows(file).map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => (
                <td key={STATIC_RULES_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
