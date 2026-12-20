// The current-format gate. Every live page shows the default format only.
// Older formats belong in the /format spec, the /docs pin note, CHANGELOG.md and bench/published/.
// It fails when:
// 1. a site data file a live page shows uses a format other than the default: Claude counts
//    on a built page, the health series, or an accuracy file whose section is on a built page,
// 2. a built page shows "Earlier runs, Terset 1.x", "new in 1.x" for an older format, "new in 0.x.y"
//    for an older package release, a "Terset 1.x" label for an older format (the /format spec keeps
//    its history), or calls an older format current or default,
// 3. a built page hides its content in more than DETAILS_MAX <details> folds inside <main>.
// check-build.ts runs it on dist/client. Run it alone with `node scripts/check-current-format.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_VERSION, PAGE_PATHS } from '../src/data/site.ts';
import { DEFAULT_FORMAT } from '../src/data/versions.ts';
import type { BuiltPage } from './check-pages.ts';

/** The most <details> folds one page may keep in <main>: only optional raw tables or dumps. */
export const DETAILS_MAX = 2;

export interface AccuracyInput {
  readonly name: string;
  readonly tersetFormat: string;
  /** A built page shows this file's section. */
  readonly live: boolean;
}

export interface DataInputs {
  readonly defaultFormat: string;
  readonly claude: { readonly status: 'pending' } | { readonly status: 'ready'; readonly tersetFormat?: string; readonly model: string; readonly live: boolean };
  readonly health: { readonly tersetFormat: string };
  readonly accuracy: readonly AccuracyInput[];
}

/** Every live data file whose format is not the default. */
export function staleDataProblems({ defaultFormat, claude, health, accuracy }: DataInputs): string[] {
  const problems: string[] = [];
  if (claude.status === 'ready' && claude.live && claude.tersetFormat !== defaultFormat) {
    problems.push(`claude-counts.json: a live page shows counts in Format ${claude.tersetFormat ?? 'unknown'}, not the default ${defaultFormat}. Recount, or keep them off the pages`);
  }
  if (health.tersetFormat !== defaultFormat) problems.push(`health-data.json: uses Format ${health.tersetFormat}, not the default ${defaultFormat}`);
  for (const file of accuracy) {
    if (file.live && file.tersetFormat !== defaultFormat) problems.push(`${file.name}: a live page shows it, but it uses Format ${file.tersetFormat}, not the default ${defaultFormat}`);
  }
  return problems;
}

const ENTITIES: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&#39;': "'", '&nbsp;': ' ' };

/** The <main> element of a page, or null. Pages have one main and never nest it. */
function mainOf(html: string): string | null {
  const start = html.search(/<main[\s>]/u);
  const end = html.lastIndexOf('</main>');
  return start === -1 || end < start ? null : html.slice(start, end);
}

/** The text a reader sees: tags become spaces, entities their characters, scripts and styles drop out. */
function visibleText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gu, ' ')
    .replace(/<[^>]*>/gu, ' ')
    .replace(/&(?:amp|lt|gt|quot|#x27|#39|nbsp);/gu, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/gu, ' ');
}

const EARLIER_RUNS = /Earlier runs, Terset 1\.\d+/gu;
// "new in" or "added in" a format (1.7) or a package release (0.10.0), in any letter case.
const NEW_IN = /\b(?:new|added) in (\d+\.\d+(?:\.\d+)?)(?![\d.]*\d)/giu;
const STALE_CONVERTER_LINK = /https:\/\/terset\.dev\/#b2\b/gu;
const BROAD_OLD_PIN = /decoders older than 0\.10\.0,\s*pass/iu;
const RELEASE = /^\d+\.\d+\.\d+$/u;
const OLD_LABEL = /\bTerset (1\.[0-6])(?![\d])/gu;
// An older format named in the same sentence after "current", "latest" or "default", or before "is the default".
const CALLED_CURRENT = /\b(?:current|latest|default)\b[^.]{0,40}?\b(?:format|version|Terset|is)\s+(1\.[0-6])(?![\d])/giu;
const CALLED_DEFAULT = /\b(?:Terset|[Ff]ormat)(?: version)? (1\.[0-6])(?![\d])[^.]{0,30}?\b(?:by default|is the default|is current|is the latest)/gu;

/** Pages that may name older formats: the /format spec keeps every version's rules. */
const HISTORY_PAGES: ReadonlySet<string> = new Set(['/format']);

function distinct(values: Iterable<string>): string[] {
  return [...new Set(values)];
}

/** Why "new in <version>" is stale, or null when it names the current format or package release. */
function staleNewIn(version: string, defaultFormat: string, packageVersion: string): string | null {
  if (RELEASE.test(version)) return version === packageVersion ? null : 'an older package release framed as new';
  return version === defaultFormat ? null : 'an older format framed as new';
}

/** Every built page that shows an older format or release as current or new, or hides content in folds. */
export function stalePageProblems(pages: readonly BuiltPage[], defaultFormat: string, packageVersion: string = PACKAGE_VERSION): string[] {
  const problems: string[] = [];
  for (const { path, html } of pages) {
    const main = mainOf(html);
    if (main === null) {
      problems.push(`${path}: has no <main> element to check`);
      continue;
    }
    let text = visibleText(main);
    if (EARLIER_RUNS.test(text)) problems.push(`${path}: shows "Earlier runs, Terset 1.", an older format on a live page`);
    text = text.replace(EARLIER_RUNS, ' ');
    for (const version of distinct([...text.matchAll(NEW_IN)].map((match) => match[1] ?? ''))) {
      const why = staleNewIn(version, defaultFormat, packageVersion);
      if (why !== null) problems.push(`${path}: shows "new in ${version}", ${why}`);
    }
    if (!HISTORY_PAGES.has(path)) {
      for (const version of distinct([...text.matchAll(OLD_LABEL)].map((match) => match[1] ?? ''))) problems.push(`${path}: shows "Terset ${version}", an older format on a live page`);
    }
    const called = [...text.matchAll(CALLED_CURRENT), ...text.matchAll(CALLED_DEFAULT)].map((match) => match[1] ?? '');
    for (const version of distinct(called)) problems.push(`${path}: calls format ${version} current or default`);
    const folds = main.match(/<details[\s>]/gu)?.length ?? 0;
    if (folds > DETAILS_MAX) problems.push(`${path}: has ${String(folds)} <details> folds in <main>, at most ${String(DETAILS_MAX)}. Show the content, or cut it`);
  }
  return problems;
}

const DATA = fileURLToPath(new URL('../src/data/', import.meta.url));

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(DATA, name), 'utf8'));
}

function formatOf(value: unknown, name: string): string {
  if (typeof value === 'object' && value !== null && 'tersetFormat' in value && typeof value.tersetFormat === 'string') return value.tersetFormat;
  throw new Error(`${name}: has no tersetFormat`);
}

/** Accuracy files with a format, and the section id that shows each one on a page. */
const ACCURACY_FILES = [
  { name: 'accuracy-results.json', anchor: 'accuracy' },
  { name: 'flat-baselines-results.json', anchor: 'flat-baselines' },
  { name: 'budgets-accuracy-results.json', anchor: 'budgets' },
  { name: 'weather-15-accuracy-results.json', anchor: 'weather15' },
  { name: 'weather-12-accuracy-results.json', anchor: 'weather12' },
  { name: 'health-accuracy-results.json', anchor: 'health-data' },
] as const;

const GENERATED = fileURLToPath(new URL('../src/generated/', import.meta.url));

/** The raw agent files the worker serves (benchmark.md, llms.txt and the rest). They count as live too. */
export function generatedTexts(dir: string = GENERATED): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md') || name.endsWith('.txt'))
    .map((name) => readFileSync(join(dir, name), 'utf8'));
}

/** The committed data files, with each accuracy file live when a built page holds its section. */
export function committedDataInputs(pages: readonly BuiltPage[], raw: readonly string[] = generatedTexts()): DataInputs {
  const claude = readJson('claude-counts.json');
  const texts = [...pages.map(({ html }) => html), ...raw];
  const model = typeof claude === 'object' && claude !== null && 'status' in claude && claude.status === 'ready' && 'model' in claude && typeof claude.model === 'string' ? claude.model : null;
  return {
    defaultFormat: DEFAULT_FORMAT,
    // The pages and raw files name the counting model next to every Claude count.
    claude: model !== null ? { status: 'ready', tersetFormat: formatOf(claude, 'claude-counts.json'), model, live: texts.some((text) => text.includes(model)) } : { status: 'pending' },
    health: { tersetFormat: formatOf(readJson('health-data.json'), 'health-data.json') },
    accuracy: ACCURACY_FILES.map(({ name, anchor }) => ({
      name,
      tersetFormat: formatOf(readJson(name), name),
      live: pages.some(({ html }) => html.includes(`id="${anchor}"`)),
    })),
  };
}

/** The built pages in dist/client, as check-build.ts reads them. Missing pages are left out; check-build reports them. */
export function builtPages(client: string): BuiltPage[] {
  return PAGE_PATHS.flatMap((path) => {
    const file = join(client, path === '/' ? 'index.html' : `${path.slice(1)}.html`);
    return existsSync(file) ? [{ path, html: readFileSync(file, 'utf8') }] : [];
  });
}

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const README_PATHS = ['README.md', 'packages/terset/README.md', 'packages/terset-py/README.md', 'packages/terset-rs/README.md'] as const;

export interface CheckedReadme {
  readonly path: string;
  readonly text: string;
}

/** Every committed README that shows a stale release tag, old converter hash, or broad old-decoder pin. */
export function staleReadmeProblems(
  readmes: readonly CheckedReadme[],
  defaultFormat: string = DEFAULT_FORMAT,
  packageVersion: string = PACKAGE_VERSION,
): string[] {
  const problems: string[] = [];
  for (const { path, text } of readmes) {
    if (EARLIER_RUNS.test(text)) problems.push(`${path}: shows "Earlier runs, Terset 1.", an older format in a README`);
    for (const version of distinct([...text.matchAll(NEW_IN)].map((match) => match[1] ?? ''))) {
      const why = staleNewIn(version, defaultFormat, packageVersion);
      if (why !== null) problems.push(`${path}: shows "new/added in ${version}", ${why}`);
    }
    if (STALE_CONVERTER_LINK.test(text)) problems.push(`${path}: links to https://terset.dev/#b2 instead of https://terset.dev/try`);
    if (BROAD_OLD_PIN.test(text)) problems.push(`${path}: recommends format 1.6 to all decoders older than 0.10.0; scope to 0.9.x readers`);
  }
  return problems;
}

export function committedReadmes(root: string = REPO_ROOT): CheckedReadme[] {
  return README_PATHS.flatMap((path) => {
    const full = join(root, path);
    return existsSync(full) ? [{ path, text: readFileSync(full, 'utf8') }] : [];
  });
}

/** All checks on one build and the committed READMEs. */
export function currentFormatProblems(pages: readonly BuiltPage[]): string[] {
  return [
    ...staleDataProblems(committedDataInputs(pages)),
    ...stalePageProblems(pages, DEFAULT_FORMAT),
    ...staleReadmeProblems(committedReadmes()),
  ];
}

if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  const client = fileURLToPath(new URL('../dist/client/', import.meta.url));
  const pages = builtPages(client);
  const problems = pages.length === 0 ? ['dist/client has no built pages. Run the site build first'] : currentFormatProblems(pages);
  if (problems.length > 0) {
    console.error(`check-current-format FAIL: ${String(problems.length)} problem(s)`);
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }
  console.log(`check-current-format PASS: ${String(pages.length)} pages show Format ${DEFAULT_FORMAT} only, with at most ${String(DETAILS_MAX)} folds each.`);
}
