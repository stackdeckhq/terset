// The hero: what Terset is, the install lines, and one before and after.
// Four made-up users sit side by side as compact JSON and as Terset. The field names
// JSON repeats on every record are marked, and so is the one header row Terset writes
// instead. Under each panel a token bar on one shared scale shows the saving, with the
// rules line counted, not hidden. Everything is server HTML: no script, no load motion.
import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { COUNTERS, benchTotals, compareTokens, formatCount } from '../../data/numbers.ts';
import { REAL, toonGapLine } from '../../data/real.ts';
import { CRATE_NAME, INSTALL_COMMANDS, PYPI_NAME } from '../../data/site.ts';
import { SIZES } from '../../data/sizes.ts';
import { WORKED_EXAMPLE } from '../../data/worked-example.ts';
import { WRITE_PROFILE_ANCHOR, writeProfileHomeLine } from '../../data/write-profile.ts';
import { WRITE_PROFILE_RUN } from '../../data/write-profile-run.ts';
import { jsonTokens } from '../../lib/highlight.ts';
import { highlight, tokenize } from '../../lib/format.ts';
import { esc } from '../../lib/text.ts';
import { CopyButton } from '../CopyButton.tsx';
import { ArrowIcon } from '../Icons.tsx';

const { json: JSON_TOKENS, data: DATA_TOKENS, prompt: PROMPT_TOKENS } = SIZES.worked;
const RULES_TOKENS = PROMPT_TOKENS - DATA_TOKENS;
const SAVED = JSON_TOKENS - PROMPT_TOKENS;
// The bars and the caption claim a saving, so the build fails if the example stops saving.
if (SAVED <= 0) throw new Error(`The hero example must use fewer tokens than JSON, rules included (${String(PROMPT_TOKENS)} vs ${String(JSON_TOKENS)})`);
const LINES = tokenize(WORKED_EXAMPLE.terset);
/** One table row per record. */
const RECORDS = LINES.filter((line) => line.kind === 'row').length;

/** The field names Terset writes once, in its header row. */
const HEADER_INDEX = LINES.findIndex((line) => line.kind === 'header');
const FIELDS: readonly string[] = LINES[HEADER_INDEX]?.cells ?? [];
if (FIELDS.length === 0) throw new Error('The hero example must encode to a table with a header row');

/** Compact JSON with every repeated field name marked. Returns the HTML and how many names it marked. */
function markedJson(text: string): { readonly html: string; readonly marked: number } {
  const tokens = jsonTokens(text);
  let marked = 0;
  const html = tokens
    .map((token, i) => {
      const isKey = token.startsWith('"') && tokens[i + 1] === ':';
      if (isKey && FIELDS.includes(token.slice(1, -1))) {
        marked++;
        return `<mark class="rep">${esc(token)}</mark>`;
      }
      if (isKey) return `<span class="jk">${esc(token)}</span>`;
      return esc(token);
    })
    .join('');
  return { html, marked };
}

const JSON_VIEW = markedJson(WORKED_EXAMPLE.json);
const TERSET_HTML = highlight(WORKED_EXAMPLE.terset, { align: true })
  .split('\n')
  .map((line, index) => (index === HEADER_INDEX ? `<mark class="once">${line}</mark>` : line))
  .join('\n');

/** Every benchmark case summed, rules included. Shown only while Terset is smaller than both. */
const HEADLINE = ((): { readonly cases: number; readonly vsJson: string; readonly vsToon: string; readonly toonGap: string; readonly toonWins: number } | null => {
  if (COUNTERS === null) return null;
  const totals = benchTotals(COUNTERS.o200k);
  if (totals.terset >= totals.json || totals.terset >= totals.toon) return null;
  return {
    cases: COUNTERS.o200k.cases.length,
    vsJson: compareTokens(totals.terset, totals.json, 'compact JSON'),
    vsToon: compareTokens(totals.terset, totals.toon, 'TOON'),
    toonGap: toonGapLine(COUNTERS.o200k.cases, REAL),
    toonWins: COUNTERS.o200k.cases.filter((row) => row.toon < row.terset).length,
  };
})();

/** The write profile, for records a model writes back: its scope and the measured result. */
const WRITE_LINE = writeProfileHomeLine(WRITE_PROFILE_RUN);

const share = (tokens: number): string => `${((tokens / JSON_TOKENS) * 100).toFixed(2)}%`;

const HERO_INSTALLS: readonly { readonly lang: string; readonly command: string }[] = [
  { lang: 'JavaScript', command: INSTALL_COMMANDS.npm },
  { lang: 'Python', command: `pip install ${PYPI_NAME}` },
  { lang: 'Rust', command: `cargo add ${CRATE_NAME}` },
];

function HeroInstall() {
  const id = useId();
  return (
    <dl className="hero-install">
      {HERO_INSTALLS.map((item, index) => (
        <div key={item.lang} className="hi-row">
          <dt>{item.lang}</dt>
          <dd>
            <code id={`${id}-${String(index)}`}>{item.command}</code>
            <CopyButton getText={() => item.command} describedBy={`${id}-${String(index)}`} onLight />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Ledger() {
  return (
    <figure className="ledger" aria-labelledby="ledger-cap">
      <div className="lg-panels">
        <section className="lg-panel lg-json" aria-label={`Before: compact JSON, ${String(JSON_TOKENS)} tokens`}>
          <header className="lg-h">
            <span className="lg-name">Before: JSON</span>
            <span className="lg-count">
              <b>{formatCount(JSON_TOKENS)}</b> tokens
            </span>
          </header>
          <pre className="lg-body" dangerouslySetInnerHTML={{ __html: JSON_VIEW.html }} />
          <p className="lg-note">
            Field names written <b>{String(JSON_VIEW.marked)}</b> times.
          </p>
          <div className="lg-bar" aria-hidden="true">
            <span className="lg-seg seg-json" style={{ width: '100%' }} />
          </div>
        </section>
        <section className="lg-panel lg-terset" aria-label={`After: Terset, ${String(PROMPT_TOKENS)} tokens with its rules line`}>
          <header className="lg-h">
            <span className="lg-name">After: Terset</span>
            <span className="lg-count">
              <b>{formatCount(PROMPT_TOKENS)}</b> tokens
            </span>
          </header>
          <div className="lg-scroll" tabIndex={0} role="region" aria-label="The same users as Terset. Scrolls sideways on narrow screens.">
            <pre className="lg-rules">{WORKED_EXAMPLE.rules}</pre>
            <pre className="lg-body" dangerouslySetInnerHTML={{ __html: TERSET_HTML }} />
          </div>
          <p className="lg-note">
            Field names written <b>once</b>. The first line is the rules line, sent once per prompt.
          </p>
          <div className="lg-bar" aria-hidden="true">
            <span className="lg-seg seg-data" style={{ width: share(DATA_TOKENS) }} />
            <span className="lg-seg seg-rules" style={{ width: share(RULES_TOKENS) }} />
            <span className="lg-seg seg-saved" style={{ width: share(SAVED) }}>
              <span>{String(SAVED)} fewer</span>
            </span>
          </div>
        </section>
      </div>
      <figcaption id="ledger-cap" className="lg-cap">
        <span className="lg-key">
          <i className="k-data" aria-hidden="true" /> data {String(DATA_TOKENS)}
          <i className="k-rules" aria-hidden="true" /> rules line {String(RULES_TOKENS)}
          <i className="k-saved" aria-hidden="true" /> saved {String(SAVED)}
        </span>
        <span>
          {String(RECORDS)} made-up users. With its rules line, Terset sends {String(SAVED)} fewer tokens than compact JSON, which is JSON with no spaces or line breaks. Tokens are the text pieces a model reads and bills by, counted here with the open o200k_base tokenizer.
        </span>
      </figcaption>
    </figure>
  );
}

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="h-hero">
      <div className="hero-head">
        <h1 id="h-hero">
          Same data.
          <br />
          <span className="grad">Fewer tokens.</span>
        </h1>
        <div className="hero-copy">
          <p className="lead">Terset turns a list of JSON records into one compact table for a language model to read. Field names are written once, not on every record. It decodes back to the exact same JSON.</p>
          <HeroInstall />
        </div>
      </div>
      <Ledger />
      <div className="hero-foot">
        <div className="hero-notes">
          {HEADLINE !== null && (
            <p className="hero-proof">
              Across all {String(HEADLINE.cases)} benchmark cases, rules included, Terset used{' '}
              <Link to="/benchmark" className="lead-num">
                {HEADLINE.vsJson}
              </Link>{' '}
              and {HEADLINE.vsToon}, another table format for prompts. {HEADLINE.toonGap} TOON is smaller in {String(HEADLINE.toonWins)} of {String(HEADLINE.cases)} cases.{' '}
              <Link to="/benchmark">See every case</Link>
            </p>
          )}
          <p className="hero-proof">
            {WRITE_LINE}{' '}
            <Link to="/benchmark" hash={WRITE_PROFILE_ANCHOR}>
              See the run
            </Link>{' '}
            or{' '}
            <Link to="/docs" hash="write">
              read how it works
            </Link>
            .
          </p>
        </div>
        <div className="actions">
          <Link to="/" hash="b2" className="btn btn-lg btn-primary">
            Try your JSON <ArrowIcon />
          </Link>
          <Link to="/docs" className="btn btn-lg btn-line">
            Read the docs
          </Link>
        </div>
      </div>
    </section>
  );
}
