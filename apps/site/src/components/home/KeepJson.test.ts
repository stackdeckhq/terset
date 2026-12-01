// "When to keep something else" explains the config sample from its own counts.
// The config has no table, so rulesFor gives no rules and Terset can only tie or beat JSON by a little.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BENCH } from '../../data/numbers.ts';
import { SAMPLES } from '../../data/samples.ts';
import { CHILD_MARGIN_LINE, OLD_READER_LINE } from '../../data/versions.ts';
import { encode, rulesFor } from '../../lib/format.ts';
import { KeepJson, configWhy } from './KeepJson.tsx';

describe('when to keep JSON', () => {
  it('sends no rules for the config sample, as the line says', () => {
    expect(rulesFor(encode(SAMPLES.config))).toBe('');
  });

  it('says what the config sample counts show, a tie included', () => {
    expect(configWhy({ json: 99, toon: 118, terset: 99 })).toBe('Nothing to put in a table, so Terset sends no rules and ties compact JSON.');
    expect(configWhy({ json: 99, toon: 118, terset: 97 })).toBe('Nothing to put in a table, so Terset sends no rules and saves little over compact JSON.');
    expect(configWhy({ json: 99, toon: 118, terset: 101 })).toBe('Nothing to put in a table, so Terset sends no rules, and compact JSON is still smaller.');
    expect(configWhy(null)).toBe('Nothing to put in a table, so Terset sends no rules and has little to save.');
  });

  it('shows the line for the committed config counts', () => {
    const config = BENCH.status === 'ready' ? BENCH.samples.config : null;
    const html = renderToStaticMarkup(createElement(KeepJson));
    expect(html).toContain(configWhy(config));
    expect(html).not.toContain('pure cost');
  });

  it('names what the write profile leaves to JSON and links its docs', () => {
    const html = renderToStaticMarkup(createElement(KeepJson));
    expect(html).toContain('<b>The model writes lists or deep nesting</b>');
    expect(html).toContain('For lists inside records, keyed maps, deeper nesting and columns that change type, ask for answers in JSON.');
    expect(html).toContain('href="/docs#write"');
    expect(html).not.toContain('nested answers');
  });

  it('says when lists stay JSON and what older readers need, not that lists always stay JSON', () => {
    const html = renderToStaticMarkup(createElement(KeepJson));
    expect(html).toContain(CHILD_MARGIN_LINE);
    expect(html).toContain(OLD_READER_LINE.replaceAll('"', '&quot;'));
    expect(html).not.toContain('stays JSON inside its cell');
  });
});
