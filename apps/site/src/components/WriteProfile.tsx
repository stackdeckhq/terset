// The Writing section of /benchmark: models writing records as JSON, TOON and the write profile.
// It takes the data as a prop, so a test can render it from a changed copy and prove that every
// number comes from the data. Cells and lines are built in data/write-profile.ts.
import type { WriteProfileFile } from '../data/write-profile-run.ts';
import {
  WRITE_PROFILE_ANCHOR,
  WRITE_PROFILE_HEAD,
  WRITE_PROFILE_TABLE_NOTE,
  WRITE_PROFILE_TITLE,
  writeProfileLimits,
  writeProfileLinks,
  writeProfileMethod,
  writeProfileResultLines,
  writeProfileRows,
} from '../data/write-profile.ts';
import { inline } from '../lib/markdown.ts';
import { Fold } from './Fold.tsx';
import { Text } from './WorkloadParts.tsx';

/** A short list whose lines may hold inline code. */
function CodeLines({ lines }: { readonly lines: readonly string[] }) {
  return (
    <ul className="steps-list">
      {lines.map((line) => (
        <li key={line} dangerouslySetInnerHTML={{ __html: inline(line) }} />
      ))}
    </ul>
  );
}

function TokenTable({ file }: { readonly file: WriteProfileFile }) {
  return (
    <div className="tablewrap scroll-x on-light" tabIndex={0} role="region" aria-label="Write profile output tokens table, scrolls sideways on small screens">
      <table className="bt bt-work">
        <caption className="sr">For each model, the output tokens of each answer form, and how many fewer the write profile used</caption>
        <thead>
          <tr>
            {WRITE_PROFILE_HEAD.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {writeProfileRows(file).map(([model = '', ...cells]) => (
            <tr key={model}>
              <th scope="row">{model}</th>
              {cells.map((cell, index) => (
                <td key={WRITE_PROFILE_HEAD[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WriteProfileSection({ file }: { readonly file: WriteProfileFile }) {
  return (
    <section className="doc-section bench-sec" id={WRITE_PROFILE_ANCHOR} aria-labelledby="writing-h">
      <h2 id="writing-h">{WRITE_PROFILE_TITLE}</h2>
      <Text>
        {writeProfileResultLines(file).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Text>
      <TokenTable file={file} />
      <p className="tbl-note">{WRITE_PROFILE_TABLE_NOTE}</p>
      <Text>
        <CodeLines lines={writeProfileLimits(file)} />
      </Text>
      <div className="folds">
        <Fold title="How the writing test ran" about="What each model was asked, how answers were scored, and every answer on file.">
          <Text>
            <CodeLines lines={writeProfileMethod(file)} />
            <ul className="steps-list work-links">
              {writeProfileLinks(file).map((link) => (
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
