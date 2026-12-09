// What search engines show for each page: its title, description and JSON-LD.
// Titles say what the page is in the words people search for the problem.
// They name no other format, with one exception: the owner approved naming TOON in the /compare
// title, since that page compares Terset, TOON and JSON. seo.test.ts allows it there and nowhere else.
// No number is typed here; copy with a number reads it from a data module.
// The JSON-LD holds only facts the page itself shows, read from site.ts.
import { GOOGLE_SITE_VERIFICATION, MORE_NAV, NAV, PACKAGE_LANGUAGES, PACKAGE_LICENSE, PACKAGE_VERSION, pageUrl, REPO_URL, SITE_NAME, TAGLINE } from './site.ts';
import type { DocPagePath, PagePath } from './site.ts';
import { HOME_FAQ } from './home-faq.ts';

/** Longest title a results page shows in full. */
export const TITLE_MAX = 60;
/** Longest description a results page shows in full. */
export const DESCRIPTION_MAX = 160;

export interface PageSeo {
  readonly title: string;
  readonly description: string;
}

export const PAGE_SEO: Readonly<Record<PagePath, PageSeo>> = {
  '/': {
    title: 'Terset: JSON for LLM prompts in fewer tokens',
    description: 'Terset writes JSON records as one compact table, so an LLM reads the same data in fewer tokens. Try the converter, or install it for JS, Python or Rust.',
  },
  '/try': {
    title: 'Try Terset: convert JSON for LLM prompts',
    description: 'Paste JSON records and get Terset from the real encoder, with its rules line, a round-trip check and sizes next to compact JSON and TOON.',
  },
  '/docs': {
    title: 'Terset docs: encode JSON for LLM prompts, install and API',
    description: 'Install Terset for JavaScript, Python or Rust, encode JSON for an LLM prompt, read records a model writes, and look up every function and limit.',
  },
  '/format': {
    title: 'Terset format spec: compact tables for JSON data',
    description: 'Every Terset format rule: root objects and arrays, counted and keyed tables, dotted columns, cells, quoting, nesting, decoding and the write profile.',
  },
  '/benchmark': {
    title: 'Terset benchmark: LLM prompt tokens vs JSON',
    description: 'Token counts for Terset, TOON and compact JSON on every sample case and on real files, a seed sweep per case, input cost, the write profile and the method.',
  },
  '/workload': {
    title: 'Terset on real JSON files: input tokens per format',
    description: 'Input tokens for Terset, compact JSON and TOON on two real JSON files, counted with the same tokenizers as the benchmark.',
  },
  '/agents': {
    title: 'Terset for coding agents: LLM prompt, skill and llms.txt',
    description: 'What a coding agent needs to send JSON data to an LLM with Terset: a prompt to paste, the agent guide, a skill file, the spec and llms.txt.',
  },
  '/compare': {
    title: 'Terset vs TOON vs JSON: tokens in LLM prompts',
    description: 'The same records in Terset, TOON and compact JSON, side by side, with token totals and when JSON or TOON is the better pick.',
  },
  '/recipes': {
    title: 'JSON records in LLM prompts with AI SDK and LangChain',
    description: 'Copy-paste code that sends JSON records to an LLM as Terset with the AI SDK, LangChain JS or LangChain Python, and reads written records back.',
  },
};

/** The title and description of one page, with their og and twitter copies. */
export function seoMeta(path: PagePath) {
  const { title, description } = PAGE_SEO[path];
  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ];
}

/** The home page's meta: its own copy, plus the tag that proves ownership to Google. */
export function homeMeta() {
  return [...seoMeta('/'), { name: 'google-site-verification', content: GOOGLE_SITE_VERIFICATION }];
}

export type JsonLdValue = string | number | boolean | null | JsonLd | readonly JsonLdValue[];
export interface JsonLd {
  readonly [key: string]: JsonLdValue;
}

export interface JsonLdScript {
  readonly type: 'application/ld+json';
  readonly children: string;
}

/** One JSON-LD script for a page head. `<` is escaped, so the text can never close the script tag. */
export function jsonLdScript(data: JsonLd): JsonLdScript {
  return { type: 'application/ld+json', children: JSON.stringify(data).replace(/</gu, '\\u003c') };
}

function graph(nodes: readonly JsonLd[]): JsonLd {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** The home page: the site itself, the source code it ships and the FAQ it shows. */
export function homeJsonLd(): JsonLdScript[] {
  const url = pageUrl('/');
  return [
    jsonLdScript(
      graph([
        { '@type': 'WebSite', name: SITE_NAME, url, description: PAGE_SEO['/'].description },
        {
          '@type': 'SoftwareSourceCode',
          name: SITE_NAME,
          description: TAGLINE,
          license: PACKAGE_LICENSE,
          codeRepository: REPO_URL,
          programmingLanguage: PACKAGE_LANGUAGES,
          version: PACKAGE_VERSION,
          url,
        },
        {
          '@type': 'FAQPage',
          mainEntity: HOME_FAQ.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ]),
    ),
  ];
}

/** The pages whose tables are a published dataset: token counts anyone can rerun. */
export const DATASET_PAGES: readonly DocPagePath[] = ['/benchmark', '/workload'];

function datasetNode(path: DocPagePath, headline: string): JsonLd {
  return {
    '@type': 'Dataset',
    name: headline,
    description: PAGE_SEO[path].description,
    url: pageUrl(path),
    license: PACKAGE_LICENSE,
    isAccessibleForFree: true,
    isBasedOn: REPO_URL,
  };
}

/** The nav label of a doc page, in the header or the footer, which its breadcrumb repeats. */
function navLabel(path: DocPagePath): string {
  const link = [...NAV, ...MORE_NAV].find((item) => item.to === path && item.hash === undefined);
  if (link === undefined) throw new Error(`No nav link for ${path}`);
  return link.label;
}

/** The pages that are a tool in the browser, not an article. */
export const APP_PAGES: readonly DocPagePath[] = ['/try'];

/** The main node of a doc page: a web application for a tool page, else an article. */
function pageNode(path: DocPagePath, headline: string): JsonLd {
  const url = pageUrl(path);
  const description = PAGE_SEO[path].description;
  if (APP_PAGES.includes(path)) {
    return { '@type': 'WebApplication', name: headline, description, url, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, inLanguage: 'en' };
  }
  return { '@type': 'TechArticle', headline, description, url, inLanguage: 'en' };
}

/** A doc page: an article or a tool under its visible h1, and its place under home. */
export function docJsonLd(path: DocPagePath, headline: string): JsonLdScript[] {
  const url = pageUrl(path);
  return [
    jsonLdScript(
      graph([
        pageNode(path, headline),
        ...(DATASET_PAGES.includes(path) ? [datasetNode(path, headline)] : []),
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: SITE_NAME, item: pageUrl('/') },
            { '@type': 'ListItem', position: 2, name: navLabel(path), item: url },
          ],
        },
      ]),
    ),
  ];
}
