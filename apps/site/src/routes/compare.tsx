import { Link, createFileRoute } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { BenchChart } from '../components/BenchChart.tsx';
import { CodeBlock, colorize } from '../components/CodeBlock.tsx';
import { DocPage, docHead } from '../components/DocPage.tsx';
import { ACCURACY } from '../data/accuracy.ts';
import {
  COMPARE_FORMATS,
  COMPARE_KICKER,
  COMPARE_LEAD,
  COMPARE_SHAPE_LINE,
  COMPARE_TITLE,
  compareInputLine,
  compareIntroLine,
  compareOverlapLine,
  comparePairedLine,
  compareKeepLines,
  compareLabels,
  compareSampleLines,
  compareScoresLine,
  compareTotalsLine,
  compareUnevenLine,
} from '../data/compare.ts';
import { COMPARE } from '../data/generated.ts';
import { BENCH, COUNTERS, TOON_BEST_NOTE } from '../data/numbers.ts';
import type { Counters } from '../data/numbers.ts';
import { isCurrentFormat } from '../data/versions.ts';
import { inline } from '../lib/markdown.ts';

export const Route = createFileRoute('/compare')({
  head: () => docHead('/compare', COMPARE_TITLE),
  component: ComparePage,
});

/** The accuracy section on /benchmark: its id there. */
const ACCURACY_ANCHOR = 'accuracy';

/** This page counts with o200k_base alone, so it names no model vendor. Null while the bench is pending. */
const O200K: Counters | null = COUNTERS === null ? null : { o200k: COUNTERS.o200k, claude: null };

function Text({ children }: { readonly children: ReactNode }) {
  return <div className="bench-text">{children}</div>;
}

function Lines({ lines }: { readonly lines: readonly string[] }) {
  return (
    <ul className="steps-list">
      {lines.map((line) => (
        <li key={line} dangerouslySetInnerHTML={{ __html: inline(line) }} />
      ))}
    </ul>
  );
}

function SameDataSection() {
  const labels = compareLabels(COMPARE);
  return (
    <section className="doc-section bench-sec" id="same-data" aria-labelledby="same-h">
      <h2 id="same-h">The same data in each</h2>
      <Text>
        {compareSampleLines(COMPARE).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Text>
      <CodeBlock label={labels.json} text={COMPARE.json} html={colorize('json', COMPARE.json)} />
      <div className="sent-pair">
        <CodeBlock label={labels.toon} text={COMPARE.toon} wrap={false} />
        <CodeBlock label={labels.terset} text={`${COMPARE.rules}\n${COMPARE.terset}`} wrap={false} />
      </div>
      <Text>
        <p>Both tables are shown as plain text. The gaps are tabs. The first Terset line is its rules line, which goes right before the data.</p>
        <p>{COMPARE_SHAPE_LINE}</p>
        {O200K === null ? null : <p>{compareUnevenLine(O200K.o200k)}</p>}
      </Text>
    </section>
  );
}

function ComparePage() {
  return (
    <DocPage kicker={COMPARE_KICKER} title={COMPARE_TITLE} lead={COMPARE_LEAD}>
      <div className="bench-page">
        <section className="doc-section bench-sec" id="formats" aria-labelledby="formats-h">
          <h2 id="formats-h">What each format is</h2>
          <Text>
            <dl className="compare-formats">
              {COMPARE_FORMATS.map((format) => (
                <div key={format.name}>
                  <dt>{format.name}</dt>
                  <dd dangerouslySetInnerHTML={{ __html: inline(format.about) }} />
                </div>
              ))}
            </dl>
          </Text>
        </section>
        <SameDataSection />
        <section className="doc-section bench-sec" id="tokens" aria-labelledby="tokens-h">
          <h2 id="tokens-h">Token totals</h2>
          <Text>
            <p>Made-up data in common shapes, all drawn from one fixed seed. {TOON_BEST_NOTE}</p>
          </Text>
          <BenchChart bench={BENCH} counters={O200K} headingId="compare-bench-h" flat table={false} />
          {O200K === null ? null : (
            <Text>
              <p>{compareTotalsLine(O200K.o200k)}</p>
            </Text>
          )}
        </section>
        {/* Shown only while the accuracy run uses the default format. A rerun turns it back on. */}
        {isCurrentFormat(ACCURACY.tersetFormat) && (
          <section className="doc-section bench-sec" id="accuracy" aria-labelledby="accuracy-h">
            <h2 id="accuracy-h">Answer accuracy</h2>
            <Text>
              <p>{compareIntroLine(ACCURACY)}</p>
              <p>{compareScoresLine(ACCURACY)}</p>
              <p>{comparePairedLine(ACCURACY)}</p>
              <p>{compareOverlapLine(ACCURACY)}</p>
              <p>{compareInputLine(ACCURACY)}</p>
              <p>
                Every table, interval and answer:{' '}
                <Link to="/benchmark" hash={ACCURACY_ANCHOR}>
                  the benchmark
                </Link>
                .
              </p>
            </Text>
          </section>
        )}
        <section className="doc-section bench-sec" id="keep" aria-labelledby="keep-h">
          <h2 id="keep-h">When to keep JSON, and when TOON is smaller</h2>
          <Text>
            {O200K === null ? null : <Lines lines={compareKeepLines(O200K.o200k)} />}
            <p>
              The method, the limits and every count: <Link to="/benchmark">the benchmark</Link>.
            </p>
          </Text>
        </section>
      </div>
    </DocPage>
  );
}
