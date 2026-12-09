// The hero's moving proof: four made-up users as compact JSON turn into Terset. Each
// value flies from its place in the JSON to its cell in the table, the first use of each
// field name flies up to the header, and the names JSON repeats drop away. The token
// count runs down to the Terset total, rules line included.
// The server HTML shows the finished Terset, so a reader with no script, or one who asks
// for less motion, gets the result with no movement. With script, the JSON shows first
// and the change plays once when the panel is in view; the tabs replay it.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { formatCount, pct } from '../../data/numbers.ts';
import { useReducedMotion } from '../../lib/motion.ts';
import { SIZES } from '../../data/sizes.ts';
import { WORKED_EXAMPLE } from '../../data/worked-example.ts';
import { morphJson, morphTerset } from './hero-morph.ts';

const { json: JSON_TOKENS, prompt: PROMPT_TOKENS } = SIZES.worked;
// The panel claims a saving, so the build fails if the example stops saving.
if (PROMPT_TOKENS >= JSON_TOKENS) throw new Error(`The hero example must use fewer tokens than JSON, rules included (${String(PROMPT_TOKENS)} vs ${String(JSON_TOKENS)})`);

const JSON_VIEW = morphJson(WORKED_EXAMPLE.json);
const TERSET_HTML = morphTerset(WORKED_EXAMPLE.terset, WORKED_EXAMPLE.input);
const RECORDS = Array.isArray(WORKED_EXAMPLE.input.users) ? WORKED_EXAMPLE.input.users.length : 0;

type Phase = 'json' | 'morph' | 'terset';

/** How long the change takes, in milliseconds. */
const FLY_MS = 950;
const ROW_GAP_MS = 70;
const START_MS = 260;
const FRESH_AT_MS = START_MS + FLY_MS - 150;
/** How long the JSON stays on screen before the change plays on its own. */
const HOLD_MS = 1500;

const EASE = 'cubic-bezier(.2,.75,.15,1)';

/** Counts the shown total down from JSON to Terset. Returns a stop function. */
function countDown(node: Text, from: number, to: number, delay: number, duration: number): () => void {
  let frame = 0;
  const start = performance.now() + delay;
  const tick = (now: number): void => {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const eased = 1 - (1 - t) ** 3;
    node.nodeValue = formatCount(Math.round(from + (to - from) * eased));
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
  };
}

/** Starts every animation of the change. Measures both layers first; the hidden one still has its layout. */
function playMorph(root: HTMLElement, count: Text | null): { readonly done: Promise<unknown>; readonly stop: () => void } {
  const json = root.querySelector<HTMLElement>('.hm-json');
  const terset = root.querySelector<HTMLElement>('.hm-terset');
  const running: Animation[] = [];
  if (json === null || terset === null) return { done: Promise.resolve(), stop: () => undefined };
  let lastRow = 0;
  for (const target of terset.querySelectorAll<HTMLElement>('[data-t]')) {
    const row = Number(target.dataset.r ?? '0');
    lastRow = Math.max(lastRow, row);
    const source = json.querySelector<HTMLElement>(`[data-m="${CSS.escape(target.dataset.t ?? '')}"]`);
    if (source === null) {
      running.push(target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: FRESH_AT_MS, fill: 'backwards' }));
      continue;
    }
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const delay = START_MS + row * ROW_GAP_MS;
    running.push(source.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' }));
    running.push(target.animate([{ transform: `translate(${String(from.left - to.left)}px, ${String(from.top - to.top)}px)` }, { transform: 'none' }], { duration: FLY_MS, delay, easing: EASE, fill: 'backwards' }));
  }
  for (const mark of json.querySelectorAll<HTMLElement>('mark.rep')) {
    running.push(mark.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.92)' }], { duration: 380, easing: 'ease-in', fill: 'forwards' }));
  }
  running.push(json.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: START_MS, fill: 'forwards' }));
  for (const bit of terset.querySelectorAll<HTMLElement>('.hm-new')) {
    running.push(bit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: FRESH_AT_MS + lastRow * ROW_GAP_MS, fill: 'backwards' }));
  }
  const stopCount = count === null ? () => undefined : countDown(count, JSON_TOKENS, PROMPT_TOKENS, START_MS, FLY_MS + lastRow * ROW_GAP_MS);
  return {
    done: Promise.all(running.map((animation) => animation.finished)),
    stop: () => {
      stopCount();
      for (const animation of running) animation.cancel();
    },
  };
}

const subscribeNothing = (): (() => void) => () => undefined;

export function HeroMorph() {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const total = useRef<HTMLElement>(null);
  // False on the server and during hydration, true after: the server shows the finished table.
  const live = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const still = useReducedMotion();
  const moving = live && !still;
  /** The reader's choice, or the change once it starts on its own. Null until then. */
  const [chosen, setChosen] = useState<Phase | null>(null);
  const phase: Phase = chosen ?? (moving ? 'json' : 'terset');

  useEffect(() => {
    const node = root.current;
    if (!moving || node === null || !('IntersectionObserver' in window)) return undefined;
    let timer = 0;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        timer = window.setTimeout(() => {
          setChosen((now) => now ?? 'morph');
        }, HOLD_MS);
      },
      { threshold: 0.6 },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      window.clearTimeout(timer);
    };
  }, [moving]);

  useLayoutEffect(() => {
    const node = root.current;
    if (phase !== 'morph' || node === null) return undefined;
    const count = total.current?.firstChild;
    const run = playMorph(node, count instanceof Text ? count : null);
    let stopped = false;
    run.done.then(
      () => {
        if (!stopped) setChosen('terset');
      },
      () => undefined,
    );
    return () => {
      stopped = true;
      run.stop();
    };
  }, [phase]);

  const show = (next: 'json' | 'terset'): void => {
    setChosen(next === 'terset' && moving ? 'morph' : next);
  };
  const shown = phase === 'json' ? 'json' : 'terset';

  return (
    <figure className="hm" ref={root} data-phase={phase} data-live={live ? '' : undefined} aria-labelledby={`${id}-cap`}>
      <div className="hm-h">
        <fieldset className="seg hm-tabs">
          <legend className="sr">Show the users as</legend>
          {(['json', 'terset'] as const).map((key) => (
            <span key={key}>
              <input type="radio" id={`${id}-${key}`} name={`${id}-view`} value={key} checked={shown === key} onChange={() => {
                  show(key);
                }}
              />
              <label htmlFor={`${id}-${key}`}>{key === 'json' ? 'JSON' : 'Terset'}</label>
            </span>
          ))}
        </fieldset>
        <p className="hm-count">
          {/* A new node per phase: the count down writes to it, and React never reuses a text it did not write. */}
          <b key={phase} ref={total}>{formatCount(phase === 'terset' ? PROMPT_TOKENS : JSON_TOKENS)}</b> tokens
          <span className="hm-delta">{pct(PROMPT_TOKENS, JSON_TOKENS)}</span>
        </p>
      </div>
      <div className="hm-stage">
        <pre className="hm-layer hm-json" dangerouslySetInnerHTML={{ __html: JSON_VIEW.html }} />
        <div className="hm-layer hm-terset">
          <pre className="hm-rules hm-new">{WORKED_EXAMPLE.rules}</pre>
          <pre className="hm-code" dangerouslySetInnerHTML={{ __html: TERSET_HTML }} />
        </div>
      </div>
      <figcaption id={`${id}-cap`} className="hm-cap">
        {String(RECORDS)} made-up users: {formatCount(JSON_TOKENS)} tokens as compact JSON, {formatCount(PROMPT_TOKENS)} as Terset with its rules line. Counted with o200k_base.
      </figcaption>
    </figure>
  );
}
