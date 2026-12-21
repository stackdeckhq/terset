import { Link, createFileRoute } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AccuracyTables } from '../components/AccuracyTables.tsx';
import { BenchChart } from '../components/BenchChart.tsx';
import { CodeBlock, colorize } from '../components/CodeBlock.tsx';
import { DocPage, docHead } from '../components/DocPage.tsx';
import { FlatBaselinesTable } from '../components/FlatBaselinesTable.tsx';
import { HealthAccuracyTable } from '../components/HealthAccuracyTable.tsx';
import { HealthTable } from '../components/HealthTable.tsx';
import { LastLineTable } from '../components/LastLineTable.tsx';
import { RealTable } from '../components/RealTable.tsx';
import { StaticRulesTable } from '../components/StaticRulesTable.tsx';
import { WriteProfileSection } from '../components/WriteProfile.tsx';
import { BigNumbers } from '../components/Proof.tsx';
import { ACCURACY, accuracyComparison, accuracyIntro, accuracyOverlapLine, packedDataLine } from '../data/accuracy.ts';
import { LAST_LINE_NOTE, LAST_LINE_PAIRS_NOTE, LAST_LINE_TITLE, hasLastLineScores } from '../data/accuracy-last-line.ts';
import { BYTES, bytesLine } from '../data/bytes.ts';
import { benchmarkKeepElseAll, benchmarkLosses, benchmarkMethodShort, sampleTotalsLine } from '../data/benchmark-doc.ts';
import { FLAT_BASELINES, FLAT_BASELINES_TITLE, flatBaselinesIntro, flatBaselinesLines, flatBaselinesLinks } from '../data/flat-baselines.ts';
import { HEALTH, healthIntro, healthLines } from '../data/health.ts';
import { HEALTH_ACCURACY, healthAccuracyLines, healthAccuracyMethod } from '../data/health-accuracy.ts';
import { BENCH, BENCH_FILE, COUNTERS, countersHeadline, countersNamed, countersPageNote } from '../data/numbers.ts';
import { proofHeading } from '../data/proof.ts';
import { REAL, realIntro, realLines } from '../data/real.ts';
import { STATIC_RULES, STATIC_RULES_TABLE_NOTE, STATIC_RULES_TITLE, staticRulesIntro, staticRulesLines, staticRulesNotes } from '../data/static-rules.ts';
import { SWEEP, sweepIntro, sweepLines, sweepTitle } from '../data/sweep.ts';
import { ARCHIVE_NOTE, DEFAULT_FORMAT, isCurrentFormat } from '../data/versions.ts';
import { WRITE_PROFILE_RUN } from '../data/write-profile-run.ts';
import { WORKED_EXAMPLE, WORKED_INTRO, WORKED_TITLE, workedPlacement } from '../data/worked-example.ts';
import { highlight } from '../lib/format.ts';
import { inline } from '../lib/markdown.ts';

const TITLE = 'Tokens on every case';

export const Route = createFileRoute('/benchmark')({
  head: () => docHead('/benchmark', TITLE),
  component: BenchmarkPage,
});

function Lines({ lines }: { readonly lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="steps-list">
      {lines.map((line) => (
        <li key={line} dangerouslySetInnerHTML={{ __html: inline(line) }} />
      ))}
    </ul>
  );
}

/** Running text. On wide screens it sits in the right column, so it ends on the same edge as the blocks. */
function Text({ children }: { readonly children: ReactNode }) {
  return <div className="bench-text">{children}</div>;
}

/** One JSON input, the Terset text and the rules line that come out. */
function WorkedExampleSection() {
  const example = WORKED_EXAMPLE;
  return (
    <section className="doc-section bench-sec" id="what-gets-sent" aria-labelledby="sent-h">
      <h2 id="sent-h">{WORKED_TITLE}</h2>
      <Text>
        <p>{WORKED_INTRO}</p>
      </Text>
      <div className="sent-pair">
        <CodeBlock label="JSON in" text={example.json} html={colorize('json', example.json)} />
        <CodeBlock label="Terset out" text={example.terset} html={highlight(example.terset, { align: true })} wrap={false} />
      </div>
      <CodeBlock label="Rules line for this text" text={example.rules} />
      <Text>
        <p>{workedPlacement(COUNTERS !== null && COUNTERS.claude !== null)[0]}</p>
      </Text>
    </section>
  );
}

/** When one cached staticRules() block pays for itself against compact JSON, next to the fitted rulesFor() line. */
function StaticRulesSection() {
  return (
    <section className="doc-section bench-sec" id="static-rules" aria-labelledby="static-rules-h">
      <h2 id="static-rules-h" className="with-tag">
        {STATIC_RULES_TITLE}
        <span className="tok">{STATIC_RULES.tokenizer}</span>
      </h2>
      <Text>
        <p>{staticRulesIntro(STATIC_RULES)}</p>
      </Text>
      <StaticRulesTable file={STATIC_RULES} />
      <Text>
        <p className="tbl-note">{STATIC_RULES_TABLE_NOTE}</p>
        <Lines lines={staticRulesLines(STATIC_RULES)} />
        {staticRulesNotes(STATIC_RULES).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Text>
    </section>
  );
}

/**
 * Answer accuracy, shown only while its run uses the default format. Older runs stay in
 * bench/published/; a Format 1.7 run turns this section back on with no page change.
 */
function AccuracySection() {
  if (!isCurrentFormat(ACCURACY.tersetFormat)) return null;
  const packed = packedDataLine(ACCURACY);
  return (
    <section className="doc-section bench-sec" id="accuracy" aria-labelledby="acc-h">
      <h2 id="acc-h">{proofHeading(ACCURACY)}</h2>
      <Text>
        <p>{accuracyIntro(ACCURACY)}</p>
        <p>{accuracyComparison(ACCURACY)}</p>
        {packed && <p>{packed}</p>}
      </Text>
      <BigNumbers file={ACCURACY} />
      <AccuracyTables file={ACCURACY} />
      <Text>
        <p>{accuracyOverlapLine(ACCURACY)}</p>
      </Text>
      {hasLastLineScores(ACCURACY) && (
        <div id="final-line-check">
          <h3>{LAST_LINE_TITLE}</h3>
          <Text>
            <p>{LAST_LINE_NOTE}</p>
            <p>{`Counts are out of ${String(ACCURACY.questions)} questions.`}</p>
          </Text>
          <LastLineTable file={ACCURACY} />
          <p className="tbl-note">{LAST_LINE_PAIRS_NOTE}</p>
        </div>
      )}
      {isCurrentFormat(FLAT_BASELINES.tersetFormat) && (
        <div id="flat-baselines">
          <h3>{FLAT_BASELINES_TITLE}</h3>
          <Text>
            <p>{flatBaselinesIntro(FLAT_BASELINES)}</p>
          </Text>
          <FlatBaselinesTable file={FLAT_BASELINES} />
          <Text>
            <Lines lines={flatBaselinesLines(FLAT_BASELINES)} />
            <p dangerouslySetInnerHTML={{ __html: inline(flatBaselinesLinks(FLAT_BASELINES)) }} />
          </Text>
        </div>
      )}
    </section>
  );
}

/** Results first, method last. /benchmark.md keeps every table and the full method. */
function BenchmarkPage() {
  const keepElse = benchmarkKeepElseAll(BENCH, COUNTERS);
  const sampleLine = sampleTotalsLine(BENCH, COUNTERS);
  const losses = benchmarkLosses(BENCH, COUNTERS);
  return (
    <DocPage
      kicker={BENCH.status === 'pending' ? 'Benchmark, numbers pending' : 'Benchmark'}
      title={TITLE}
      lead={[`Terset ${DEFAULT_FORMAT} against TOON and compact JSON on the same data.`, countersHeadline(BENCH, COUNTERS), countersNamed(COUNTERS), countersPageNote(BENCH, COUNTERS)].filter((part) => part !== '').join(' ')}
      actions={
        <a className="btn btn-line" href="/benchmark.md">
          Raw benchmark.md
        </a>
      }
    >
      <div className="bench-page">
        <section className="doc-section bench-sec proof-first" id="sample-cases" aria-labelledby="sum-h">
          <h2 id="sum-h">11 sample cases</h2>
          <Text>
            {sampleLine === '' ? null : <p>{sampleLine}</p>}
            {losses.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p>
              Made-up data in common shapes, from one fixed seed. See one list in all three formats on <Link to="/compare">Terset vs TOON vs JSON</Link>.
            </p>
          </Text>
          <BenchChart bench={BENCH} counters={COUNTERS} headingId="bench-h" flat />
        </section>
        {BENCH.status === 'ready' && (
          <section className="doc-section bench-sec" id="sweep" aria-labelledby="sweep-h">
            <h2 id="sweep-h" className="with-tag">
              {sweepTitle(SWEEP)}
              <span className="tok">{SWEEP.tokenizer}</span>
            </h2>
            <Text>
              <p>{sweepIntro(SWEEP)}</p>
              {/* The sample seed check reads the committed file, never the dev fixture. */}
              <Lines lines={sweepLines(SWEEP, BENCH_FILE)} />
            </Text>
          </section>
        )}
        <WorkedExampleSection />
        {BENCH.status === 'ready' && <StaticRulesSection />}
        <AccuracySection />
        <section className="doc-section bench-sec" id="real-data" aria-labelledby="real-h">
          <h2 id="real-h" className="with-tag">
            Real files
            <span className="tok">{REAL.tokenizer}</span>
          </h2>
          <Text>
            <p>
              {`${realIntro(REAL)} Details: `}
              <a href="/workload">tokens on real files</a>.
            </p>
          </Text>
          <RealTable data={REAL} />
          <Text>
            <Lines lines={realLines(REAL)} />
          </Text>
        </section>
        <section className="doc-section bench-sec" id="health-data" aria-labelledby="health-h">
          <h2 id="health-h" className="with-tag">
            Health MCP time series
            <span className="tok">{HEALTH.tokenizer}</span>
          </h2>
          <Text>
            <p>{healthIntro(HEALTH)}</p>
          </Text>
          <HealthTable data={HEALTH} />
          <Text>
            <Lines lines={healthLines(HEALTH)} />
          </Text>
          {isCurrentFormat(HEALTH_ACCURACY.tersetFormat) && (
            <>
              <h3 id="health-accuracy">Health answer accuracy, Terset {HEALTH_ACCURACY.tersetFormat}</h3>
              <HealthAccuracyTable file={HEALTH_ACCURACY} />
              <Text>
                <Lines lines={healthAccuracyLines(HEALTH_ACCURACY)} />
                <p dangerouslySetInnerHTML={{ __html: inline(healthAccuracyMethod(HEALTH_ACCURACY)) }} />
              </Text>
            </>
          )}
        </section>
        <WriteProfileSection file={WRITE_PROFILE_RUN} />
        {keepElse.length > 0 && (
          <section className="doc-section bench-sec" aria-labelledby="else-h">
            <h2 id="else-h">When to keep something else</h2>
            <Text>
              <Lines lines={keepElse} />
            </Text>
          </section>
        )}
        <section className="doc-section bench-sec" id="method" aria-labelledby="method-h">
          <h2 id="method-h">Method and limits</h2>
          <Text>
            <Lines lines={benchmarkMethodShort(BENCH)} />
            <p className="bytes-line" dangerouslySetInnerHTML={{ __html: inline(bytesLine(BYTES)) }} />
            <p dangerouslySetInnerHTML={{ __html: inline(`${ARCHIVE_NOTE} Full tables, cost and method: [benchmark.md](/benchmark.md).`) }} />
          </Text>
        </section>
      </div>
    </DocPage>
  );
}
