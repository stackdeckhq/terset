// A link copied out of Markdown or a sentence can keep the punctuation after it.
import { describe, expect, it } from 'vitest';
import { cleanLinkRedirect } from './link-cleanup.ts';

const redirectFor = (path: string): string | null => cleanLinkRedirect(new URL(`https://terset.dev${path}`))?.headers.get('location') ?? null;

describe('cleanLinkRedirect', () => {
  it('sends a path that ends in copied punctuation to the clean path', () => {
    expect(redirectFor('/llms.txt)')).toBe('/llms.txt');
    expect(redirectFor('/llms.txt):')).toBe('/llms.txt');
    expect(redirectFor('/format).')).toBe('/format');
    expect(redirectFor('/benchmark.md),')).toBe('/benchmark.md');
    expect(redirectFor('/skill/SKILL.md)')).toBe('/skill/SKILL.md');
    expect(redirectFor('/docs.')).toBe('/docs');
    expect(redirectFor('/docs;')).toBe('/docs');
  });

  it('redirects for good and keeps the query', () => {
    const response = cleanLinkRedirect(new URL('https://terset.dev/benchmark)?utm_source=reddit'));
    expect(response?.status).toBe(301);
    expect(response?.headers.get('location')).toBe('/benchmark?utm_source=reddit');
  });

  it('sends a path that is only punctuation to the home page', () => {
    expect(redirectFor('/).')).toBe('/');
  });

  it('leaves a clean path alone', () => {
    for (const path of ['/', '/docs', '/llms.txt', '/skill/SKILL.md', '/assets/index-xNH90jmF.js', '/docs/']) {
      expect(redirectFor(path), path).toBeNull();
    }
  });
});
