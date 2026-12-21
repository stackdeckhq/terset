// Answer accuracy per model: one table each, Terset first, then how much less Terset cost than each format.
// KindTable is the table by data set: Terset input tokens against compact JSON and TOON.
// Each table scrolls sideways inside its own box on small screens, never the page.
import {
  ACCURACY_FORMAT_NOTE,
  ACCURACY_KIND_NOTE,
  ACCURACY_RUNS_HEAD,
  ACCURACY_TABLE_HEAD,
  KIND_BASE_LABELS,
  KIND_BASES,
  accuracyRunsFooter,
  accuracyTableMarks,
  accuracyTableRows,
  hasListPrice,
  kindColumns,
  kindTableRows,
  publishedRunsNote,
  publishedRunsRows,
  sharedKindTokens,
  shortModelName,
  signMark,
} from '../data/accuracy.ts';
import type { AccuracyFile, AccuracyModel } from '../data/accuracy.ts';
import { PAIRED_TABLE_HEAD, PAIRED_TABLE_NOTE, PAIRED_TABLE_TITLE, pairedTableRows } from '../data/accuracy-paired.ts';

/** Input tokens by data set: the data set chart as a table. /benchmark puts it in the data set fold. */
export function KindTable({ file }: { readonly file: AccuracyFile }) {
  const columns = kindColumns(file);
  const shared = sharedKindTokens(file);
  const groupSize = shared ? 1 : file.models.length;
  return (
    <div className="acc-model">
      <h3>By data set</h3>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Input tokens by data set, scrolls sideways on small screens">
        <table className="bt bt-kind">
          <caption className="sr">{`Terset input tokens against compact JSON and against TOON, per data set and model. Minus means Terset used fewer tokens.`}</caption>
          <thead>
            <tr>
              <th scope="col" rowSpan={shared ? 1 : 2}>
                Data
              </th>
              <th scope="col" rowSpan={shared ? 1 : 2}>
                Questions
              </th>
              {KIND_BASES.map((base) => (
                <th key={base} scope={shared ? 'col' : 'colgroup'} colSpan={groupSize} className={shared ? 'grp-start' : 'grp'}>
                  {shared ? `${KIND_BASE_LABELS[base]} (o200k_base)` : KIND_BASE_LABELS[base]}
                </th>
              ))}
            </tr>
            {!shared && (
              <tr>
                {columns.map(({ base, model }, index) => (
                  <th key={`${base}-${model.id}`} scope="col" className={index % groupSize === 0 ? 'grp-start' : undefined}>
                    {shortModelName(model)}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {kindTableRows(file).map(([label, questions, ...cells]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{questions}</td>
                {cells.map((cell, index) => {
                  const column = columns[index];
                  const classes = [index % groupSize === 0 ? 'grp-start' : '', signMark(cell) ?? ''].filter(Boolean).join(' ');
                  return (
                    <td key={column === undefined ? index : `${column.base}-${column.model.id}`} className={classes === '' ? undefined : classes}>
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tbl-note">{ACCURACY_KIND_NOTE}</p>
    </div>
  );
}

/** One model's table. The lowest input tokens and cost are marked like the kind table, and so is every format Terset cost less than. */
function ModelTable({ file, model }: { readonly file: AccuracyFile; readonly model: AccuracyModel }) {
  const marks = accuracyTableMarks(model);
  return (
    <div className="acc-model">
      <h3>{model.name}</h3>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label={`Accuracy table, ${model.name}, scrolls sideways on small screens`}>
        <table className="bt">
          <caption className="sr">{`${model.name}: correct answers out of ${String(file.questions)}, accuracy, Wilson 95% interval, input tokens and cost at API list price per format, with how much less Terset cost than each format`}</caption>
          <thead>
            <tr>
              {ACCURACY_TABLE_HEAD.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {accuracyTableRows(model).map(([name, ...cells], rowIndex) => (
              <tr key={name} className={name === 'Terset' ? 'is-terset' : undefined}>
                <th scope="row">{name}</th>
                {cells.map((cell, index) => (
                  <td key={ACCURACY_TABLE_HEAD[index + 1]} className={marks[rowIndex]?.[index] ?? undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tbl-note">
        {hasListPrice(model) ? <>{model.name} at ${model.inputPerMillion} per million input tokens and ${model.outputPerMillion} per million output tokens, list price read on {model.priceReadOn}.</> : 'No API list price was recorded for this subscription run.'}
      </p>
    </div>
  );
}

/** Discordant pairs against compact JSON for every model in one table, so the counts sit side by side. */
function PairedTable({ file }: { readonly file: AccuracyFile }) {
  return (
    <div className="acc-model" id="paired-pairs">
      <h3>{PAIRED_TABLE_TITLE}</h3>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Paired answers against compact JSON, scrolls sideways on small screens">
        <table className="bt">
          <caption className="sr">Questions only Terset got right and questions only compact JSON got right, with exact two-sided McNemar p, per model</caption>
          <thead>
            <tr>
              {PAIRED_TABLE_HEAD.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pairedTableRows(file, shortModelName).map(([name, ...cells]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {cells.map((cell, index) => (
                  <td key={PAIRED_TABLE_HEAD[index + 1]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tbl-note">{PAIRED_TABLE_NOTE}</p>
    </div>
  );
}

/** The one published run behind each model's table. */
export function PublishedRunsTable({ file }: { readonly file: AccuracyFile }) {
  return (
    <>
      <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Published runs table, scrolls sideways on small screens">
        <table className="bt bt-text">
          <caption className="sr">The published accuracy run of each model, with its date and its failed or interrupted attempts</caption>
          <thead>
            <tr>
              {ACCURACY_RUNS_HEAD.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {publishedRunsRows(file).map(([runId, ...cells]) => (
              <tr key={runId}>
                <th scope="row">{runId}</th>
                {cells.map((cell, index) => (
                  <td key={ACCURACY_RUNS_HEAD[index + 1]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tbl-note">{publishedRunsNote(file)}</p>
    </>
  );
}

export function AccuracyTables({ file }: { readonly file: AccuracyFile }) {
  return (
    <div className="acc">
      {file.models.map((model) => (
        <ModelTable key={model.id} file={file} model={model} />
      ))}
      <PairedTable file={file} />
      <p className="tbl-note">{ACCURACY_FORMAT_NOTE}</p>
      <p className="tbl-note">{accuracyRunsFooter(file)}</p>
    </div>
  );
}
