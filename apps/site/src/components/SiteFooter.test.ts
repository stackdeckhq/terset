// The footer's StackDeck mark shows at 15 px. It must be a small file that loads late,
// so React does not preload it at the top of every page. The footer also links every
// plain text route, so each page leads agents to them.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RAW_FILES } from '../data/site.ts';
import { FOOTER_AGENT_FILES, SiteFooter } from './SiteFooter.tsx';

// The footer's links need a router; a plain anchor is enough for its markup.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, hash, children }: { readonly to: string; readonly hash?: string; readonly children: ReactNode }) => createElement('a', { href: hash === undefined ? to : `${to}#${hash}` }, children),
}));

const MARK = '/stackdeck-mark.png';

describe('the footer mark', () => {
  it('loads lazily and decodes off the main thread', () => {
    const img = /<img [^>]*src="\/stackdeck-mark\.png"[^>]*>/u.exec(renderToStaticMarkup(createElement(SiteFooter)))?.[0];
    expect(img).toBeDefined();
    expect(img).toContain('loading="lazy"');
    expect(img).toContain('decoding="async"');
  });

  it('is a PNG of at most 48 px and a few KB', () => {
    const png = readFileSync(new URL(`../../public${MARK}`, import.meta.url));
    expect(png.toString('latin1', 12, 16)).toBe('IHDR');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([48, 48]);
    expect(png.length).toBeLessThanOrEqual(4096);
  });
});

describe('the Powered by StackDeck link', () => {
  it('goes to the StackDeck builders page, since Terset readers are developers', () => {
    const link = /<a [^>]*aria-label="Powered by StackDeck"[^>]*>/u.exec(renderToStaticMarkup(createElement(SiteFooter)))?.[0];
    expect(link).toBeDefined();
    expect(link).toContain('href="https://stackdeck.dev/builders"');
  });
});

describe('the agent file links', () => {
  it('links every plain text route from every page, so an agent without script finds them', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(FOOTER_AGENT_FILES.map((file) => file.path).sort()).toEqual(RAW_FILES.map((file) => file.path).sort());
    for (const file of RAW_FILES) expect(html).toContain(`href="${file.path}"`);
  });

  it('lists llms.txt first, then llms-full.txt', () => {
    expect(FOOTER_AGENT_FILES.slice(0, 2).map((file) => file.path)).toEqual(['/llms.txt', '/llms-full.txt']);
  });
});
