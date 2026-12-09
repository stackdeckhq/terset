// The /workload page: input tokens on two real public files, in the default format only.
// Older model-answer runs on these files stay in bench/published/, linked at the end.
// It takes the data as props, so a test can render it from another file and prove that
// every number on the page comes from the data.
import type { RealData } from '../data/real-data-schema.ts';
import { realLines, realMethod } from '../data/real.ts';
import { ARCHIVE_NOTE } from '../data/versions.ts';
import { WORKLOAD_NOW_TITLE, workloadLead, workloadNowIntro } from '../data/workload-now.ts';
import { inline } from '../lib/markdown.ts';
import { DocPage } from './DocPage.tsx';
import { RealTable } from './RealTable.tsx';
import { Lines, Text } from './WorkloadParts.tsx';

export const WORKLOAD_TITLE = 'Tokens on real files';

export interface WorkloadPageProps {
  readonly real: RealData;
}

export function WorkloadPage({ real }: WorkloadPageProps) {
  return (
    <DocPage
      kicker="Benchmark, real files"
      title={WORKLOAD_TITLE}
      lead={workloadLead(real).join(' ')}
      actions={
        <a className="btn btn-line" href="/benchmark">
          Full benchmark
        </a>
      }
    >
      <div className="bench-page work-page">
        <section className="doc-section bench-sec proof-first" id="now" aria-labelledby="now-h">
          <h2 id="now-h" className="with-tag">
            {WORKLOAD_NOW_TITLE}
            <span className="tok">{`Token counts, ${real.tokenizer}`}</span>
          </h2>
          <Text>
            <p>{workloadNowIntro(real)}</p>
          </Text>
          <RealTable data={real} />
          <Text>
            <Lines lines={realLines(real)} />
          </Text>
        </section>

        <section className="doc-section bench-sec" id="method" aria-labelledby="method-h">
          <h2 id="method-h">Method</h2>
          <Text>
            <p className="tbl-note" dangerouslySetInnerHTML={{ __html: inline(realMethod(real)) }} />
            <p dangerouslySetInnerHTML={{ __html: inline(ARCHIVE_NOTE) }} />
          </Text>
        </section>
      </div>
    </DocPage>
  );
}
