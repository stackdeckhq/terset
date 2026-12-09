// The hero animation flies each value from its place in the JSON to its cell in the
// table. Both layers must keep their source text exactly, and every id must have a
// partner on the other side, or a cell would appear from nowhere.
import { describe, expect, it } from 'vitest';
import { encode } from '../../lib/format.ts';
import type { JsonObject } from '../../lib/format.ts';
import { WORKED_EXAMPLE } from '../../data/worked-example.ts';
import { morphJson, morphTerset } from './hero-morph.ts';

const text = (html: string): string => html.replace(/<[^>]+>/gu, '').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const ids = (html: string, attr: 'data-m' | 'data-t'): string[] => [...html.matchAll(new RegExp(`${attr}="([^"]+)"`, 'gu'))].map((match) => match[1] ?? '');

const JSON_VIEW = morphJson(WORKED_EXAMPLE.json);
const TERSET = morphTerset(WORKED_EXAMPLE.terset, WORKED_EXAMPLE.input);

describe('the JSON layer', () => {
  it('keeps the compact JSON exactly, one record per line, breaking only after a comma', () => {
    expect(text(JSON_VIEW.html)).toBe(WORKED_EXAMPLE.json);
    expect([...JSON_VIEW.html.matchAll(/<span class="jrec">/gu)]).toHaveLength(4);
    for (const piece of JSON_VIEW.html.split('<wbr>').slice(0, -1)) expect(piece.endsWith(',')).toBe(true);
  });

  it('marks every field name after its first record as repeated', () => {
    // Four records of five names each, and six names in the header.
    expect(JSON_VIEW.repeated).toBe(20 - 6);
    expect([...JSON_VIEW.html.matchAll(/<mark class="rep">/gu)]).toHaveLength(JSON_VIEW.repeated);
  });

  it('keeps quotes outside a value, so the bare text lands on its cell', () => {
    expect(JSON_VIEW.html).toContain('"<span data-m="v:users.0.name">Ada</span>"');
    expect(JSON_VIEW.html).toContain('<span data-m="v:users.0.logins">41</span>');
  });

  it('keeps a nested record whole and leaves a list of plain values unwrapped', () => {
    const { html } = morphJson('{"rows":[{"a":{"b":1},"c":2},{"a":{"b":3},"c":4}],"tags":["x","y"]}');
    expect(html.match(/<span class="jrec">/gu)).toHaveLength(2);
    expect(text(html)).toBe('{"rows":[{"a":{"b":1},"c":2},{"a":{"b":3},"c":4}],"tags":["x","y"]}');
  });
});

describe('the Terset layer', () => {
  it('keeps the encoder text exactly, tabs included', () => {
    expect(text(TERSET)).toBe(WORKED_EXAMPLE.terset);
    expect(WORKED_EXAMPLE.terset).toBe(encode(WORKED_EXAMPLE.input));
  });

  it('gives every flying cell a source in the JSON, and every source a cell', () => {
    const targets = ids(TERSET, 'data-t');
    expect(new Set(targets).size).toBe(targets.length);
    expect(new Set(targets)).toEqual(new Set(ids(JSON_VIEW.html, 'data-m')));
  });

  it('flies each header name from the first record that has it', () => {
    expect(TERSET).toContain('data-t="k:users.0.id"');
    expect(TERSET).toContain('data-t="k:users.3.note"');
    expect(TERSET).not.toContain('data-t="k:users.1.');
  });

  it('fades in what only Terset writes: the count, the colons and the empty cells', () => {
    expect(TERSET).toMatch(/<span class="hm-new"><span class="nu">4<\/span><\/span>/u);
    expect(TERSET).toContain('<span class="ab hm-new"');
  });

  it('works for any flat list of records', () => {
    const input: JsonObject = { items: [{ sku: 'a', qty: 2 }, { sku: 'b', qty: 5, tag: 'x' }] };
    const json = morphJson(JSON.stringify(input));
    const terset = morphTerset(encode(input), input);
    expect(text(terset)).toBe(encode(input));
    expect(new Set(ids(terset, 'data-t'))).toEqual(new Set(ids(json.html, 'data-m')));
  });
});
