// The hero: one measured number as the title, what Terset is in a sentence, where to
// try it and how to install it. On the right, four made-up users turn from compact JSON
// into Terset. The title's number is the benchmark total, rules line included, and the
// line under the install bar says so and links every case.
import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { COUNTERS, benchTotals, formatCount, underToon } from '../../data/numbers.ts';
import { CRATE_NAME, GO_MODULE_PATH, INSTALL_COMMANDS, PYPI_NAME } from '../../data/site.ts';
import { CopyButton } from '../CopyButton.tsx';
import { ArrowIcon } from '../Icons.tsx';
import { InstallCommand } from '../InstallLine.tsx';
import { Stack } from '../Stack.tsx';
import { HeroMorph } from './HeroMorph.tsx';

/** "52.8%": how much smaller `value` is than `base`, to one decimal, with no sign. */
export function savedShare(value: number, base: number): string {
  return `${(Math.round(((base - value) / base) * 1000) / 10).toFixed(1)}%`;
}

export interface HeroProof {
  /** How much smaller Terset is than compact JSON over every case, rules included. */
  readonly vsJson: string;
  /** The same against TOON, or null when Terset is not smaller than TOON in total. */
  readonly vsToon: string | null;
  readonly cases: number;
  readonly underToon: number;
}

/** The measured totals behind the title. Null while counts are pending or Terset is not smaller than JSON. */
export const HERO_PROOF: HeroProof | null = ((): HeroProof | null => {
  if (COUNTERS === null) return null;
  const bench = COUNTERS.o200k;
  const totals = benchTotals(bench);
  if (totals.terset >= totals.json) return null;
  return {
    vsJson: savedShare(totals.terset, totals.json),
    vsToon: totals.terset < totals.toon ? savedShare(totals.terset, totals.toon) : null,
    cases: bench.cases.length,
    underToon: underToon(bench),
  };
})();

type Lang = 'js' | 'py' | 'rs' | 'go';
const HERO_INSTALLS: readonly { readonly key: Lang; readonly lang: string; readonly command: string }[] = [
  { key: 'js', lang: 'JavaScript', command: INSTALL_COMMANDS.pnpm },
  { key: 'py', lang: 'Python', command: `pip install ${PYPI_NAME}` },
  { key: 'rs', lang: 'Rust', command: `cargo add ${CRATE_NAME}` },
  { key: 'go', lang: 'Go', command: `go get ${GO_MODULE_PATH}` },
];

/** One install bar: a radio tab per language and one copy button. Every command is in the server HTML, stacked in one slot, so switching never moves the layout. */
function HeroInstall() {
  const id = useId();
  const [lang, setLang] = useState<Lang>('js');
  const command = HERO_INSTALLS.find((item) => item.key === lang)?.command ?? INSTALL_COMMANDS.pnpm;
  return (
    <div className="ib">
      <fieldset className="seg ib-tabs">
        <legend className="sr">Install for</legend>
        {HERO_INSTALLS.map((item) => (
          <span key={item.key}>
            <input type="radio" id={`${id}-${item.key}`} name={`${id}-lang`} value={item.key} checked={lang === item.key} onChange={() => {
                setLang(item.key);
              }}
            />
            <label htmlFor={`${id}-${item.key}`}>{item.lang}</label>
          </span>
        ))}
      </fieldset>
      <code className="ib-cmd" id={`${id}-cmd`}>
        <Stack current={lang} items={HERO_INSTALLS.map((item) => ({ key: item.key, node: item.key === 'go' ? <InstallCommand command={item.command} /> : item.command }))} />
      </code>
      <CopyButton getText={() => command} describedBy={`${id}-cmd`} onLight />
    </div>
  );
}

function Title() {
  if (HERO_PROOF === null) {
    return (
      <h1 id="h-hero">
        JSON records,
        <br />
        <span className="grad">one table.</span>
      </h1>
    );
  }
  return (
    <h1 id="h-hero">
      <span className="hero-num">{HERO_PROOF.vsJson}</span> fewer tokens than JSON.
    </h1>
  );
}

/** Where the title's number comes from, in one line. */
function Footnote() {
  if (HERO_PROOF === null) return null;
  const { cases, vsToon } = HERO_PROOF;
  return (
    <p className="hero-fn">
      Total over {formatCount(cases)} benchmark cases with the o200k_base tokenizer, rules line included.
      {vsToon !== null && ` ${vsToon} fewer than TOON.`}{' '}
      <Link to="/benchmark">
        See every case <ArrowIcon />
      </Link>
    </p>
  );
}

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="h-hero">
      <div className="hero-head">
        <div className="hero-copy">
          <Title />
          <p className="lead">Terset sends JSON records to a language model as one table, each field name written once. It decodes back to the exact same JSON.</p>
          <div className="actions">
            <Link to="/try" className="btn btn-lg btn-primary">
              Try your JSON <ArrowIcon />
            </Link>
            <Link to="/docs" className="btn btn-lg btn-line">
              Read the docs
            </Link>
          </div>
          <HeroInstall />
          <Footnote />
        </div>
        <HeroMorph />
      </div>
    </section>
  );
}
