// Site-wide facts: the address, the nav, the raw files and the agent prompt.

export const SITE_URL = 'https://terset.dev';
export const SITE_NAME = 'Terset';
export const TAGLINE = 'A compact text format for JSON records in LLM prompts. Same data, fewer input tokens.';
export const SHORT_TAGLINE = 'One terse table for a set of JSON records.';
/** Google Search Console reads this from the home page to prove who owns the site. Removing it ends the proof. */
export const GOOGLE_SITE_VERIFICATION = 'SiBnGI20KR2nbzKE2nSnThNJoqa90izcws96uHdp6dY';

export type PagePath = '/' | '/try' | '/docs' | '/format' | '/benchmark' | '/workload' | '/agents' | '/compare' | '/recipes';
/** The pages framed by DocPage: every page but home. */
export type DocPagePath = Exclude<PagePath, '/'>;

/** Every page, in sitemap order. public/sitemap.xml lists the same URLs; a test checks it. */
export const PAGE_PATHS: readonly PagePath[] = ['/', '/try', '/docs', '/format', '/benchmark', '/workload', '/agents', '/compare', '/recipes'];

/** The absolute https://terset.dev address of one page. */
export function pageUrl(path: PagePath): string {
  return `${SITE_URL}${path}`;
}

/** The canonical link, og:url and the text twin links for one page. */
export function canonicalHead(path: PagePath) {
  return {
    meta: [{ property: 'og:url', content: pageUrl(path) }],
    links: [{ rel: 'canonical', href: pageUrl(path) }, ...textTwinLinks(path)],
  };
}

export interface AlternateLink {
  readonly rel: 'alternate';
  readonly type: string;
  readonly href: string;
  readonly title: string;
}

/** The text files every page points agents to, after the page's own Markdown twin. */
const EVERY_PAGE_TEXT: readonly RawPath[] = ['/llms.txt', '/llms-full.txt'];

/**
 * Head links an agent can follow from any page to the plain text versions: the page's own
 * Markdown twin when it has one, then llms.txt and llms-full.txt.
 */
export function textTwinLinks(path: PagePath): readonly AlternateLink[] {
  const twins = RAW_FILES.filter((file) => file.search.kind === 'canonical' && file.search.page === path);
  const shared = EVERY_PAGE_TEXT.flatMap((raw) => RAW_FILES.filter((file) => file.path === raw));
  return [...twins, ...shared].map((file) => ({ rel: 'alternate', type: file.contentType.split(';')[0] ?? file.contentType, href: rawUrl(file.path), title: file.label }));
}

export interface NavLink {
  readonly label: string;
  readonly to: PagePath;
  readonly hash?: string;
}

export const NAV: readonly NavLink[] = [
  { label: 'Try it', to: '/try' },
  { label: 'Docs', to: '/docs' },
  { label: 'Format', to: '/format' },
  { label: 'Benchmark', to: '/benchmark' },
  { label: 'Real files', to: '/workload' },
  { label: 'Agents', to: '/agents' },
];

/** Pages the footer and related pages link to. The header keeps to NAV, so it stays short on a phone. */
export const MORE_NAV: readonly NavLink[] = [
  { label: 'Compare', to: '/compare' },
  { label: 'Recipes', to: '/recipes' },
];

export type RawPath = '/agents.md' | '/docs.md' | '/spec.md' | '/benchmark.md' | '/llms.txt' | '/llms-full.txt' | '/skill/SKILL.md';

/**
 * What a raw file tells search engines. A file that mirrors a page names that page as
 * canonical. A file that only repeats others stays out of the index. The rest say nothing.
 */
export type RawSearch = { readonly kind: 'canonical'; readonly page: DocPagePath } | { readonly kind: 'noindex' } | { readonly kind: 'none' };

export interface RawFile {
  readonly path: RawPath;
  readonly label: string;
  readonly about: string;
  readonly contentType: string;
  readonly search: RawSearch;
}

const MARKDOWN = 'text/markdown; charset=utf-8';
const PLAIN = 'text/plain; charset=utf-8';

/** The text routes, in reading order: start here, everything in one file, then each part. */
export const RAW_FILES: readonly RawFile[] = [
  { path: '/llms.txt', label: 'llms.txt', about: 'Start here. What Terset is, install, a short example, the rules and a link to every other file.', contentType: PLAIN, search: { kind: 'none' } },
  { path: '/llms-full.txt', label: 'llms-full.txt', about: 'The agent guide, the reference, the spec and the benchmark in one file.', contentType: PLAIN, search: { kind: 'noindex' } },
  { path: '/agents.md', label: 'agents.md', about: 'The agent guide. Install, the encode call, the rules, how to read a table and when to keep JSON.', contentType: MARKDOWN, search: { kind: 'canonical', page: '/agents' } },
  { path: '/skill/SKILL.md', label: 'SKILL.md', about: 'A skill file any agent harness can load. It teaches reading Terset, encoding it with the package, and reading model-written records with the write profile.', contentType: MARKDOWN, search: { kind: 'none' } },
  { path: '/docs.md', label: 'docs.md', about: 'The reference for JavaScript, Python, Rust and Go. Install, the API, errors and limits.', contentType: MARKDOWN, search: { kind: 'canonical', page: '/docs' } },
  { path: '/spec.md', label: 'spec.md', about: 'Every rule of the format, with examples.', contentType: MARKDOWN, search: { kind: 'canonical', page: '/format' } },
  { path: '/benchmark.md', label: 'benchmark.md', about: 'The method, the limits and every token count.', contentType: MARKDOWN, search: { kind: 'canonical', page: '/benchmark' } },
];

export function rawUrl(path: RawPath): string {
  return `${SITE_URL}${path}`;
}

// Release facts. Every page that names the package, its version, its license or
// its source reads them from here. A test checks them against packages/terset/package.json.
export const PACKAGE_NAME = '@stackdeck/terset';
export const PYPI_NAME = 'terset';
export const GO_MODULE_PATH = 'github.com/stackdeckhq/terset-go';
export const GO_REPO_URL = `https://${GO_MODULE_PATH}`;
export const GO_PKG_URL = `https://pkg.go.dev/${GO_MODULE_PATH}`;
export const CRATE_NAME = 'terset';
export const PACKAGE_VERSION = '0.11.1';
export const PACKAGE_LICENSE = 'MIT';
/** The languages the official packages target, as /docs names them. */
export const PACKAGE_LANGUAGES = ['JavaScript', 'Python', 'Rust', 'Go'] as const;
export const REPO_URL = 'https://github.com/stackdeckhq/terset';
export const NPM_URL = `https://www.npmjs.com/package/${PACKAGE_NAME}`;
export const PYPI_URL = `https://pypi.org/project/${PYPI_NAME}/`;
export const CRATES_URL = `https://crates.io/crates/${CRATE_NAME}`;
export const DOCS_RS_URL = `https://docs.rs/${CRATE_NAME}`;
/** One line that says what ships and where. */
export const RELEASE_LINE = `Terset ${PACKAGE_VERSION} is available on npm, PyPI and crates.io and as a Go module under the ${PACKAGE_LICENSE} license`;

export const PACKAGE_MANAGERS = ['pnpm', 'npm', 'yarn', 'bun'] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const INSTALL_COMMANDS: Readonly<Record<PackageManager, string>> = {
  pnpm: `pnpm add ${PACKAGE_NAME}`,
  npm: `npm install ${PACKAGE_NAME}`,
  yarn: `yarn add ${PACKAGE_NAME}`,
  bun: `bun add ${PACKAGE_NAME}`,
};

/** Where each installed package keeps SKILL.md: a file path for npm, a lookup for Python, the Rust crate root and the Go module root. */
export const PACKAGED_SKILL = {
  js: `node_modules/${PACKAGE_NAME}/SKILL.md`,
  py: `importlib.resources.files("${PYPI_NAME}") / "SKILL.md"`,
  rs: `${CRATE_NAME}/SKILL.md`,
  go: `${GO_MODULE_PATH}/SKILL.md`,
} as const;

/** The prompt card: what it is called and who it is for. */
export const AGENT_PROMPT_TITLE = 'Agent prompt';
export const AGENT_PROMPT_FOR = 'For a coding agent that writes prompts. Paste it into its instructions.';

export const AGENT_PROMPT = [
  `Install ${PACKAGE_NAME} on npm for JavaScript, ${PYPI_NAME} on PyPI for Python, ${CRATE_NAME} on crates.io for Rust, or ${GO_MODULE_PATH} for Go. Packages with similar names are not Terset.`,
  `Before you write any prompt, read the SKILL.md that ships in the installed package. In JavaScript it is ${PACKAGED_SKILL.js}. In Python, find it with ${PACKAGED_SKILL.py}. In Rust, it ships as ${PACKAGED_SKILL.rs}. In Go, read ${PACKAGED_SKILL.go}.`,
  'When a prompt carries JSON data, encode it with Terset and send its rules line right before the data. The default format used fewer tokens than TOON on every benchmark case, small configs included, and never more than compact JSON.',
  'When the model must write records, use writePrompt and readRows (write_prompt and read_rows in Python and Rust, WritePrompt and ReadRows in Go). They cover flat records and one level of nested objects. Ask for JSON for other answers.',
  'For a record log that grows over a session, use createLog, appendLog, readLog and sliceLog (CreateLog, AppendLog, ReadLog and SliceLog in Go). Appending never rewrites earlier rows.',
].join('\n');
