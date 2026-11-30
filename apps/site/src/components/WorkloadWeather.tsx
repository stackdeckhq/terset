// A weather file rerun on /workload: its scores, its paired tests and its wrong answers. The same
// component shows the Terset 1.5 run, the current model result, and the earlier Terset 1.2 run.
// It takes the data as props, so a test can render it from a changed copy and prove that every
// number comes from the data. Cells and lines are built in data/workload-weather.ts.
import type { WeatherAccuracyFile } from '../data/weather-accuracy.ts';
import { NO_ANSWER } from '../data/workload.ts';
import {
  WEATHER_PAIRED_NOTE,
  WEATHER_SCORE_HEAD,
  WEATHER_WRONG_HEAD,
  weatherIntro,
  weatherLinks,
  weatherPairedHead,
  weatherPairedRows,
  weatherPairedTitle,
  weatherResultLines,
  weatherScoreRows,
  weatherTag,
  weatherTitle,
  weatherWrongRows,
  weatherWrongSummary,
  weatherWrongTitle,
} from '../data/workload-weather.ts';
import { Lines, Text } from './WorkloadParts.tsx';

/** The id of a rerun's first section, such as weather15, for links from the format 1.1 results. */
export function weatherAnchor(file: WeatherAccuracyFile): string {
  return `weather${file.tersetFormat.replace('.', '')}`;
}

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

interface GroupedTableProps {
  readonly head: readonly string[];
  readonly rows: readonly Row[];
  readonly label: string;
  readonly caption: string;
}

/** A table whose first column is the model and second the format, each model as one row group. */
function GroupedTable({ head, rows, label, caption }: GroupedTableProps) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label={`${label}, scrolls sideways on small screens`}>
      <table className="bt bt-work">
        <caption className="sr">{caption}</caption>
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        {byModel(rows).map((group) => (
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
                  <td key={head[cellIndex + 2]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function WrongTable({ file, version }: { readonly file: WeatherAccuracyFile; readonly version: string }) {
  const rows = weatherWrongRows(file);
  if (rows.length === 0) return null;
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label={`${version} wrong answers table, scrolls sideways on small screens`}>
      <table className="bt bt-wrong">
        <caption className="sr">{`Every wrong ${version} answer on the weather file: the model, the question, the expected answer and what the model said`}</caption>
        <thead>
          <tr>
            {WEATHER_WRONG_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([model, question, expected, said]) => (
            <tr key={`${model}-${question}`}>
              <td>{model}</td>
              <td className="q">{question}</td>
              <td>{expected}</td>
              <td className={said === NO_ANSWER ? 'is-none' : 'said'}>{said}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WeatherSections({ file }: { readonly file: WeatherAccuracyFile }) {
  const anchor = weatherAnchor(file);
  const version = `Terset ${file.tersetFormat}`;
  return (
    <>
      <section className="doc-section bench-sec" id={anchor} aria-labelledby={`${anchor}-h`}>
        <h2 id={`${anchor}-h`} className="with-tag">{weatherTitle(file)}<span className="tok">{weatherTag(file)}</span></h2>
        <Text>
          {weatherResultLines(file).map((line) => (
            <p key={line}>{line}</p>
          ))}
          <div className="work-file">
            <h3>How it ran</h3>
            <Lines lines={weatherIntro(file)} />
          </div>
        </Text>
        <GroupedTable
          head={WEATHER_SCORE_HEAD}
          rows={weatherScoreRows(file)}
          label={`${version} weather scores table`}
          caption={`For each model on the weather file: correct answers and whole-prompt input tokens in compact JSON, TOON, the earlier Terset version and ${version}`}
        />
        <p className="tbl-note">Input tokens are summed over every weather question.</p>
      </section>

      <section className="doc-section bench-sec" id={`${anchor}-paired`} aria-labelledby={`${anchor}-paired-h`}>
        <h2 id={`${anchor}-paired-h`}>{weatherPairedTitle(file)}</h2>
        <Text>
          <p>{WEATHER_PAIRED_NOTE}</p>
        </Text>
        <GroupedTable
          head={weatherPairedHead(file)}
          rows={weatherPairedRows(file)}
          label={`${version} paired comparison table`}
          caption={`For each model, ${version} against each other format on the same weather questions: how many only ${version} got right, how many only the other got right, the input token change, the gap in percentage points, its 95% interval and the exact McNemar p value`}
        />
      </section>

      <section className="doc-section bench-sec" id={`${anchor}-wrong`} aria-labelledby={`${anchor}-wrong-h`}>
        <h2 id={`${anchor}-wrong-h`}>{weatherWrongTitle(file)}</h2>
        <Text>
          <p>{weatherWrongSummary(file)}</p>
        </Text>
        <WrongTable file={file} version={version} />
        <Text>
          <ul className="steps-list work-links">
            {weatherLinks(file).map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </Text>
      </section>
    </>
  );
}
