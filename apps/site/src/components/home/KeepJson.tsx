// Where Terset does not help, and the limits the encoder enforces.
// Every figure comes from the bench data and reads "pending" until it is published.
import type { Trio } from '../../data/bench-schema.ts';
import type { DocsSectionId } from '../../data/docs.ts';
import { BENCH, CLAUDE, PENDING_LABEL, csvNote, formatCount, pct, tsvSizeNote } from '../../data/numbers.ts';
import { SIZE_LINE } from '../../data/size.ts';
import { CHILD_MARGIN_LINE, OLD_READER_LINE } from '../../data/versions.ts';

interface KeepItem {
  readonly title: string;
  readonly why: string;
  readonly figure?: string;
  /** A section of /docs that says more. */
  readonly docs?: { readonly section: DocsSectionId; readonly label: string };
}

const CONFIG = BENCH.status === 'ready' ? BENCH.samples.config : null;
const CSV_NOTE = csvNote(BENCH);
const TSV_NOTE = tsvSizeNote(BENCH, CLAUDE.status === 'ready');
/** The short form of TSV_ADDS in docs.ts, for the home list. */
const TSV_HOME_ADDS = 'Terset adds types, tells absent, null and empty text apart, holds nesting, states row counts and decodes to the same JSON.';

/** Why the config sample gains little. It has no table, so rulesFor gives no rules; the counts say the rest. */
export function configWhy(config: Trio | null): string {
  const head = 'Nothing to put in a table, so Terset sends no rules';
  if (config === null) return `${head} and has little to save.`;
  if (config.terset === config.json) return `${head} and ties compact JSON.`;
  if (config.terset < config.json) return `${head} and saves little over compact JSON.`;
  return `${head}, and compact JSON is still smaller.`;
}

const ITEMS: readonly KeepItem[] = [
  {
    title: 'Deep config, no lists',
    why: configWhy(CONFIG),
    figure: CONFIG === null ? `Tokens: ${PENDING_LABEL.toLowerCase()}` : `Config sample: ${formatCount(CONFIG.terset)} vs ${formatCount(CONFIG.json)} tokens, ${pct(CONFIG.terset, CONFIG.json)}`,
  },
  ...(CSV_NOTE === '' ? [] : [{ title: 'Flat lists you control', why: CSV_NOTE }]),
  ...(TSV_NOTE === '' ? [] : [{ title: 'Flat lists as TSV', why: `${TSV_NOTE} ${TSV_HOME_ADDS}` }]),
  {
    title: 'The model writes lists or deep nesting',
    why: 'The write profile covers flat records and one level of nested objects. For lists inside records, keyed maps, deeper nesting and columns that change type, ask for answers in JSON.',
    docs: { section: 'write', label: 'How a model writes records' },
  },
  { title: 'Other parsers read it', why: 'Only the JavaScript, Python and Rust packages read it.' },
  { title: 'Older Terset readers', why: OLD_READER_LINE },
];

const LIMITS: readonly string[] = [
  'A numeric -0 and nesting deeper than 500 levels are explicit errors.',
  CHILD_MARGIN_LINE,
  SIZE_LINE,
];

export function KeepJson() {
  return (
    <section className="step keep" id="when-not" aria-labelledby="h-not">
      <h2 id="h-not">When to keep something else.</h2>
      <ul className="klist">
        {ITEMS.map((item) => (
          <li key={item.title}>
            <div>
              <b>{item.title}</b>
              <span>{item.why}</span>
              {item.figure === undefined ? null : <code>{item.figure}</code>}
              {item.docs === undefined ? null : (
                <a href={`/docs#${item.docs.section}`} className="klink">
                  {item.docs.label}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      <details className="more">
        <summary>
          <h3 className="limits-h">Limits</h3>
        </summary>
        <ul className="limits">
          {LIMITS.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
