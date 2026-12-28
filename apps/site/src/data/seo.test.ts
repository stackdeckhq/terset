// The search-facing head of every page: the copy limits and the tags that carry it.
import { describe, expect, it } from 'vitest';
import { docHead } from '../components/DocPage.tsx';
import { DOCS_TITLE } from './docs.ts';
import { HOME_FAQ } from './home-faq.ts';
import { DESCRIPTION_MAX, homeJsonLd, homeMeta, jsonLdScript, PAGE_SEO, seoMeta, TITLE_MAX } from './seo.ts';
import { GOOGLE_SITE_VERIFICATION, MORE_NAV, NAV, PACKAGE_LANGUAGES, PACKAGE_LICENSE, PACKAGE_VERSION, PAGE_PATHS, RAW_FILES, rawUrl, REPO_URL, SITE_NAME, SITE_URL, TAGLINE, textTwinLinks } from './site.ts';
import type { PagePath } from './site.ts';

// Other formats a title must not name. Titles use the words people search for the problem.
const OTHER_FORMATS = /\b(?:TOON|YAML|CSV|XML|TSV)\b/iu;
// The one page the owner approved to name another format in its title: it compares them.
const COMPARE_PAGE: PagePath = '/compare';

describe('page titles and descriptions', () => {
  it('names Go on the home, docs and recipes pages', () => {
    for (const path of ['/', '/docs', '/recipes'] as const) expect(PAGE_SEO[path].description).toMatch(/\bGo\b/u);
  });

  it('has a title and a description for every page, each within its limit', () => {
    for (const path of PAGE_PATHS) {
      const { title, description } = PAGE_SEO[path];
      expect(title.length, title).toBeLessThanOrEqual(TITLE_MAX);
      expect(description.length, description).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it('gives every page its own title and description', () => {
    const titles = PAGE_PATHS.map((path) => PAGE_SEO[path].title);
    const descriptions = PAGE_PATHS.map((path) => PAGE_SEO[path].description);
    expect(new Set(titles).size).toBe(PAGE_PATHS.length);
    expect(new Set(descriptions).size).toBe(PAGE_PATHS.length);
  });

  it('uses search words and names no other format in a title, except on the compare page', () => {
    for (const path of PAGE_PATHS) {
      const { title } = PAGE_SEO[path];
      expect(title).toMatch(/\b(?:JSON|LLM|tokens?|format|benchmark)\b/iu);
      if (path !== COMPARE_PAGE) expect(title).not.toMatch(OTHER_FORMATS);
    }
  });

  it('names only TOON and JSON in the compare title', () => {
    const { title } = PAGE_SEO[COMPARE_PAGE];
    expect(title).toMatch(/\bTOON\b/u);
    expect(title.replace(/\bTOON\b/gu, '')).not.toMatch(OTHER_FORMATS);
  });

  it('proves ownership to Google on the home page only', () => {
    const tag = { name: 'google-site-verification', content: GOOGLE_SITE_VERIFICATION };
    expect(homeMeta()).toContainEqual(tag);
    for (const path of PAGE_PATHS) expect(seoMeta(path)).not.toContainEqual(tag);
  });

  it('types no number by hand', () => {
    for (const path of PAGE_PATHS) {
      expect(PAGE_SEO[path].title).not.toMatch(/\d/u);
      expect(PAGE_SEO[path].description).not.toMatch(/\d/u);
    }
  });

  it('carries the same title and description to og and twitter', () => {
    for (const path of PAGE_PATHS) {
      const { title, description } = PAGE_SEO[path];
      expect(seoMeta(path)).toEqual([
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
      ]);
    }
  });

  it('puts the doc page copy in its head, with the canonical link and the text twins', () => {
    const head = docHead('/format', 'The Terset format');
    expect(head.meta).toEqual([...seoMeta('/format'), { property: 'og:url', content: 'https://terset.dev/format' }]);
    expect(head.links).toEqual([
      { rel: 'canonical', href: 'https://terset.dev/format' },
      { rel: 'alternate', type: 'text/markdown', href: 'https://terset.dev/spec.md', title: 'spec.md' },
      { rel: 'alternate', type: 'text/plain', href: 'https://terset.dev/llms.txt', title: 'llms.txt' },
      { rel: 'alternate', type: 'text/plain', href: 'https://terset.dev/llms-full.txt', title: 'llms-full.txt' },
    ]);
  });
});

describe('text twin links for agents', () => {
  it('points every page at llms.txt and llms-full.txt', () => {
    for (const path of PAGE_PATHS) {
      const hrefs = textTwinLinks(path).map((link) => link.href);
      expect(hrefs).toContain(rawUrl('/llms.txt'));
      expect(hrefs).toContain(rawUrl('/llms-full.txt'));
    }
  });

  it('names each mirrored page its own Markdown file first', () => {
    for (const file of RAW_FILES) {
      if (file.search.kind !== 'canonical') continue;
      expect(textTwinLinks(file.search.page)[0]).toEqual({ rel: 'alternate', type: 'text/markdown', href: rawUrl(file.path), title: file.label });
    }
    expect(textTwinLinks('/').map((link) => link.title)).toEqual(['llms.txt', 'llms-full.txt']);
  });
});

/** The parsed JSON of every JSON-LD script in a head. */
function ldBlocks(scripts: readonly { readonly type: string; readonly children: string }[]): unknown[] {
  return scripts.map((script) => {
    expect(script.type).toBe('application/ld+json');
    const parsed: unknown = JSON.parse(script.children);
    return parsed;
  });
}

describe('structured data', () => {
  it('escapes < so the text cannot close its script tag', () => {
    const script = jsonLdScript({ name: '</script><script>alert(1)</script>' });
    expect(script.children).not.toContain('<');
    expect(JSON.parse(script.children)).toEqual({ name: '</script><script>alert(1)</script>' });
  });

  it('describes the home page as the site and the source code, from site.ts', () => {
    expect(ldBlocks(homeJsonLd())).toEqual([
      {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/`, description: PAGE_SEO['/'].description },
          {
            '@type': 'SoftwareSourceCode',
            name: SITE_NAME,
            description: TAGLINE,
            license: PACKAGE_LICENSE,
            codeRepository: REPO_URL,
            programmingLanguage: PACKAGE_LANGUAGES,
            version: PACKAGE_VERSION,
            url: `${SITE_URL}/`,
          },
          {
            '@type': 'FAQPage',
            mainEntity: HOME_FAQ.map(({ question, answer }) => ({
              '@type': 'Question',
              name: question,
              acceptedAnswer: { '@type': 'Answer', text: answer },
            })),
          },
        ],
      },
    ]);
  });

  it('describes a doc page as an article with its breadcrumb', () => {
    expect(ldBlocks(docHead('/docs', DOCS_TITLE).scripts)).toEqual([
      {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'TechArticle', headline: DOCS_TITLE, description: PAGE_SEO['/docs'].description, url: `${SITE_URL}/docs`, inLanguage: 'en' },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Docs', item: `${SITE_URL}/docs` },
            ],
          },
        ],
      },
    ]);
  });

  it('describes the converter page as a free web application, not an article', () => {
    const [block] = ldBlocks(docHead('/try', 'Try Terset on your JSON').scripts);
    const nodes = (block as { readonly '@graph': readonly Record<string, unknown>[] })['@graph'];
    expect(nodes[0]).toEqual({
      '@type': 'WebApplication',
      name: 'Try Terset on your JSON',
      description: PAGE_SEO['/try'].description,
      url: `${SITE_URL}/try`,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      inLanguage: 'en',
    });
    expect(nodes.some((node) => node['@type'] === 'TechArticle')).toBe(false);
  });

  it('names each doc page in its breadcrumb as the header or footer nav does', () => {
    for (const { label, to } of [...NAV, ...MORE_NAV]) {
      if (to === '/') continue;
      const [block] = ldBlocks(docHead(to, label).scripts);
      expect(JSON.stringify(block)).toContain(JSON.stringify({ '@type': 'ListItem', position: 2, name: label, item: `${SITE_URL}${to}` }));
    }
  });
});
