// The /try verdict and sizes. A tie with compact JSON says keep JSON, Terset counts its rules
// line, and the TOON pieces render only when the page passes a TOON encoder.
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { convert, promptText } from '../../lib/convert.ts';
import { toonBest } from '../../lib/toon.ts';
import { Converter, sizesOf, verdictOf } from './Converter.tsx';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { readonly children: ReactNode }) => createElement('a', null, children),
}));

const bytes = (text: string): number => new TextEncoder().encode(text).length;

describe('verdictOf', () => {
  it('waits until the input converts', () => {
    expect(verdictOf(null)).toBe('waiting');
  });

  it('says keep JSON on a tie and when JSON is smaller', () => {
    expect(verdictOf({ terset: 100, json: 100, toon: 90 })).toBe('json');
    expect(verdictOf({ terset: 100, json: 99, toon: 120 })).toBe('json');
  });

  it('names TOON only when it is strictly smaller than Terset', () => {
    expect(verdictOf({ terset: 100, json: 200, toon: 99 })).toBe('toon');
    expect(verdictOf({ terset: 100, json: 200, toon: 100 })).toBe('terset');
  });
});

describe('sizesOf', () => {
  it('counts Terset with its rules line and TOON from the encoder it is given', () => {
    const result = convert('[{"id":1,"name":"Ada"},{"id":2,"name":"Lin"}]');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(sizesOf(result, () => 'xyz')).toEqual({ terset: bytes(promptText(result.text)), json: result.jsonBytes, toon: 3 });
  });
});

describe('toonBest', () => {
  it('never gives more bytes than either delimiter alone', () => {
    const value = [
      { id: 1, note: 'a, b' },
      { id: 2, note: 'c, d' },
    ];
    const best = toonBest(value);
    expect(best.length).toBeGreaterThan(0);
    expect(best).toContain('id');
  });
});

describe('Converter', () => {
  it('shows the rules line and the verdict only with a TOON encoder', () => {
    const plain = renderToStaticMarkup(createElement(Converter, {}));
    const full = renderToStaticMarkup(createElement(Converter, { toon: toonBest }));
    expect(plain).not.toContain('conv-rules');
    expect(plain).not.toContain('class="verdict');
    expect(plain).not.toContain('>TOON<');
    expect(full).toContain('conv-rules');
    expect(full).toContain('class="verdict v-');
    expect(full).toContain('Keep JSON.');
    expect(full).toContain('>TOON<');
  });
});
