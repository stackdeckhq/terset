// Renders the README blocks that come from the docs source (docs.ts).
// Each block sits between marker comments:
//   <!-- docs:install -->
//   ...
//   <!-- /docs:install -->
// scripts/update-readmes.ts rewrites them. docs.test.ts fails on any drift.
import { encode as tokenize } from 'gpt-tokenizer/encoding/o200k_base';
import benchRaw from './bench-results.json' with { type: 'json' };
import claudeRaw from './claude-counts.json' with { type: 'json' };
import { ACCURACY, accuracyComparison, accuracyOverlapLine, accuracyReadmeBlock } from './accuracy.ts';
import { TOON_BEST_NOTE, benchSummary as caseSummary, benchTableRows, benchTotals, benchTotalsRow, formatCount, totalsNote, tsvSizeNote, underJson, underToon } from './bench.ts';
import type { BenchFile } from './bench.ts';
import { benchmarkKeepElse, benchmarkMethod } from './benchmark-doc.ts';
import type { ClaudeCounts } from './claude-counts-schema.ts';
import { COST_TABLE_HEAD, bothCountsFormat, buildCounters, costMethod, currentClaude, costTableRows, costTotalsRow, counterLosses, priceLine } from './counters.ts';
import type { Counter, Counters } from './counters.ts';
import {
  BADGES,
  COMPARE_CSV,
  COMPARE_TOON_SHAPE,
  DOC_LANGS,
  FAQ_NAME,
  FAQ_RULES,
  FAQ_STABLE,
  FAQ_STRUCTURED,
  INSTALL,
  LANG_FENCE,
  LANG_LABELS,
  LANG_NOTES,
  NAMES,
  NEVER_BY_HAND,
  OFFICIAL_LINE,
  PITCH_HIGHLIGHTS,
  PITCH_INTRO,
  QUICK_START,
  README_REFERENCE,
  TSV_ADDS,
  WHEN_NOT,
  implementationsMarkdown,
  quickStartCommand,
  quickStartSteps,
} from './docs.ts';
import { WRITE_HEADING, WRITE_SAMPLE, writeIntro, writeNotes } from './docs-write.ts';
import { goReadmeSection, howItWorks, rustBenchmarksBlock, rustReadmeSection, sessionExamples } from './docs-readme-shared.ts';
import { WRITE_PROFILE_ANCHOR, writeProfileFewerLine, writeProfileReadmeLine } from './write-profile.ts';
import { WRITE_PROFILE_RUN } from './write-profile-run.ts';
import type { DocLang, ReadmeLang } from './docs.ts';
import { PRICES } from './prices.ts';
import { GO_IMPORT_LINE, GO_USAGE_LINES, IMPORT_LINE, PY_IMPORT_LINE, PY_USAGE_LINES, RS_IMPORT_LINE, RS_USAGE_LINES, USAGE_LINES } from '../lib/format.ts';
import { CRATE_NAME, GO_MODULE_PATH, INSTALL_COMMANDS, PYPI_NAME, RAW_FILES, rawUrl, SITE_URL, TAGLINE } from './site.ts';
import type { RawPath } from './site.ts';
import { SWEEP, sweepReadmeLine } from './sweep.ts';
import { ARCHIVE_NOTE, DEFAULT_FORMAT, PUBLISHED_RUNS_URL, isCurrentFormat } from './versions.ts';
import { WORKED_EXAMPLE, WORKED_README_PLACEMENT, rulesAndData, workedExampleAtSize } from './worked-example.ts';
import type { WorkedExample } from './worked-example.ts';

/** The three READMEs that carry full docs blocks. Paths are from the repository root. */
export const README_FILES = {
  root: 'README.md',
  js: 'packages/terset/README.md',
  py: 'packages/terset-py/README.md',
} as const;
export type ReadmeId = keyof typeof README_FILES;
export const README_IDS: readonly ReadmeId[] = ['root', 'js', 'py'];

/** All four READMEs rewritten by update-readmes.ts, including the Rust crate README. */
export const ALL_README_FILES = {
  ...README_FILES,
  rs: 'packages/terset-rs/README.md',
} as const;
export type AnyReadmeId = keyof typeof ALL_README_FILES;
export const ALL_README_IDS: readonly AnyReadmeId[] = ['root', 'js', 'py', 'rs'];

export type BlockName = 'header' | 'pitch' | 'quick' | 'contents' | 'see-it' | 'install' | 'install-py' | 'use' | 'use-py' | 'rust' | 'go' | 'compare' | 'how-it-works' | 'bench-summary' | 'bench-details' | 'when-not' | 'faq' | 'reference' | 'implementations' | 'agents' | 'rust-benchmarks';

/** The text files an agent reads first, linked from the quick start. */
const FIRST_AGENT_FILES: readonly RawPath[] = ['/llms.txt', '/agents.md', '/llms-full.txt'];

const fence = (lang: string, text: string): string => `\`\`\`${lang}\n${text}\n\`\`\``;
const CONVERTER_URL = `${SITE_URL}/try`;
const CONVERTER_LABEL = 'Try it with your JSON';

function header(lang: ReadmeLang): string {
  const badges = BADGES[lang].map((badge) => `  <img src="${badge.src}" alt="${badge.alt}">`);
  return [
    '<p align="center">',
    '  <img src="https://terset.dev/brand/terset-mark.svg" alt="Terset" width="64" height="64">',
    '</p>',
    '',
    '<h1 align="center">Terset</h1>',
    '',
    `<p align="center">${OFFICIAL_LINE[lang]}</p>`,
    '',
    `<p align="center">${TAGLINE}</p>`,
    '',
    '<p align="center">',
    ...badges,
    '</p>',
    '',
    `<p align="center"><a href="${SITE_URL}">terset.dev</a> · <a href="${SITE_URL}/docs">Docs</a> · <a href="${CONVERTER_URL}">${CONVERTER_LABEL}</a></p>`,
  ].join('\n');
}

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
export function githubAnchor(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/gu, '')
    .replaceAll(' ', '-');
}

/** The h2 headings of a Markdown text, outside code fences, in order. */
export function h2Headings(text: string): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) inFence = !inFence;
    else if (!inFence && line.startsWith('## ')) out.push(line.slice(3).trim());
  }
  return out;
}

function contents(headings: readonly string[]): string {
  return ['**Contents**', '', ...headings.map((heading) => `- [${heading}](#${githubAnchor(heading)})`)].join('\n');
}

/** Where each README keeps the full runnable example for a language. */
const FULL_EXAMPLE_ANCHOR: Readonly<Record<ReadmeId, Partial<Record<DocLang, string>>>> = {
  root: { js: '#use-it', py: '#python', rs: '#rust', go: '#go' },
  js: { js: '#use-it' },
  py: { py: '#use-it' },
};

/** The install line and the two calls, the same lines the agent files show. */
const QUICK_CODE: Readonly<Record<DocLang, { readonly install: string; readonly code: string }>> = {
  js: { install: INSTALL_COMMANDS.npm, code: [IMPORT_LINE, ...USAGE_LINES].join('\n') },
  py: { install: `pip install ${PYPI_NAME}`, code: [PY_IMPORT_LINE, ...PY_USAGE_LINES].join('\n') },
  rs: { install: `cargo add ${CRATE_NAME}`, code: [RS_IMPORT_LINE, ...RS_USAGE_LINES].join('\n') },
  go: { install: `go get ${GO_MODULE_PATH}`, code: [GO_IMPORT_LINE, ...GO_USAGE_LINES].join('\n') },
};

/**
 * Install and the two calls, right under the pitch, so a reader or an agent can start
 * without scrolling. The full runnable example stays under Use it.
 */
function quick(id: ReadmeId): string {
  const langs: readonly DocLang[] = id === 'root' ? DOC_LANGS : [id];
  const anchors = FULL_EXAMPLE_ANCHOR[id];
  const full = new Intl.ListFormat('en').format(langs.map((lang) => `[${LANG_LABELS[lang]}](${anchors[lang] ?? '#use-it'})`));
  const agentLinks = FIRST_AGENT_FILES.flatMap((path) => RAW_FILES.filter((file) => file.path === path)).map((file) => `[${file.label}](${rawUrl(file.path)})`);
  const perLang = langs.flatMap((lang) => {
    const label = langs.length > 1 ? [`${LANG_LABELS[lang]}:`] : [];
    return [...label, fence('sh', QUICK_CODE[lang].install), fence(LANG_FENCE[lang], QUICK_CODE[lang].code)];
  });
  return [
    '**Quick start**',
    ...perLang,
    `\`data\` is any JSON object or array. Send the rules right before the data. When the model must write records, see [${WRITE_HEADING}](#${githubAnchor(WRITE_HEADING)}). Full example: ${full}.`,
    `For agents: ${agentLinks.join(', ')}. [All agent files](#for-agents).`,
  ].join('\n\n');
}

function install(lang: DocLang): string {
  const info = INSTALL[lang];
  return [...info.commands.map((item) => fence('sh', item.command)), info.note].join('\n\n');
}

function use(lang: ReadmeLang, compactWrite = false): string {
  const name = NAMES[lang];
  const sample = QUICK_START[lang];
  const notes = writeNotes(lang);
  const writePart = compactWrite
    ? [
        `#### Write records in ${LANG_LABELS[lang]}`,
        `Same write profile as [${WRITE_HEADING}](#${githubAnchor(WRITE_HEADING)}) above, with \`${name.writePrompt}\` and \`${name.readRows}\`.`,
        fence(LANG_FENCE[lang], WRITE_SAMPLE[lang].code),
        'Output:',
        fence('text', WRITE_SAMPLE[lang].output),
        `- ${notes[2] ?? ''}`,
      ]
    : [
        `### ${WRITE_HEADING}`,
        writeIntro(lang),
        fence(LANG_FENCE[lang], WRITE_SAMPLE[lang].code),
        'Output:',
        fence('text', WRITE_SAMPLE[lang].output),
        [...notes, `**Measured.** ${writeProfileReadmeLine(WRITE_PROFILE_RUN)}`].map((note) => `- ${note}`).join('\n'),
      ];
  return [
    `Use \`${name.rulesFor}(text)\` for one result. For a cached system prompt, call \`${name.staticRules}\` once with the same options as \`${name.encode}\`. The \`${name.rules}\` constant covers only legacy tables.`,
    `Save this as \`${sample.filename}\`.`,
    fence(LANG_FENCE[lang], sample.code),
    fence('sh', quickStartCommand(lang)),
    'Output (the gaps are tabs):',
    fence('text', sample.output),
    quickStartSteps(lang)
      .map((step, index) => `${String(index + 1)}. ${step}`)
      .join('\n'),
    NEVER_BY_HAND,
    [`**${LANG_LABELS[lang]} details**`, '', ...LANG_NOTES[lang].map((note) => `- ${note}`)].join('\n'),
    ...writePart,
    sessionExamples(lang),
  ].join('\n\n');
}

function exampleCounts(example: WorkedExample) {
  const { json, terset } = example;
  const prompt = rulesAndData(example);
  const jsonTokens = tokenize(json).length;
  const promptTokens = tokenize(prompt).length;
  const row = (label: string, value: string, tokens: number): string =>
    `| ${label} | ${String(Buffer.byteLength(value))} | ${String(tokens)} |`;
  return {
    jsonTokens,
    promptTokens,
    table: [
      '| Format | Bytes | Tokens |',
      '| --- | --- | --- |',
      row('Terset data alone', terset, tokenize(terset).length),
      row('Terset data plus rules', prompt, promptTokens),
      row('Compact JSON', json, jsonTokens),
    ].join('\n'),
  };
}

function largerExample(): readonly string[] {
  for (const count of [10, 25, 50]) {
    const measured = exampleCounts(workedExampleAtSize(count));
    // Show a saving of at least 10% after paying for the rules.
    if (measured.promptTokens > measured.jsonTokens * 0.9) continue;
    return [
      `Repeat the same record shapes to make ${String(count)} users, each with a unique ID. With the rules included, Terset uses ${String(measured.jsonTokens - measured.promptTokens)} fewer tokens.`,
      measured.table,
    ];
  }
  throw new Error('No larger README example saves at least 10% of tokens with the rules included.');
}

/** The "See it" example: JSON in, the Terset text and rules line out, and where they go. */
function seeIt(): string {
  const example = WORKED_EXAMPLE;
  const measured = exampleCounts(example);
  const saving = measured.jsonTokens - measured.promptTokens;
  const comparison = saving === 0 ? 'the same number of tokens' : `${String(Math.abs(saving))} ${saving > 0 ? 'fewer' : 'more'} tokens`;
  return [
    `[${CONVERTER_LABEL}](${CONVERTER_URL})`,
    'The same data, as compact JSON and as Terset.',
    fence('json', example.json),
    fence('text', example.terset),
    'The gaps between cells are real tab characters.',
    'The rules line for this text. It holds only the rules this text needs:',
    fence('text', example.rules),
    `${WORKED_README_PLACEMENT} The [benchmark page](${SITE_URL}/benchmark#what-gets-sent) shows the full prompt.`,
    'Counts use the `o200k_base` tokenizer. The rules line and the data are counted together with a newline between them.',
    measured.table,
    `With the rules included, four records use ${comparison} in Terset.`,
    ...largerExample(),
  ].join('\n\n');
}

/** The Claude counts the READMEs show: only counts made with the default format, as on the site. */
function shownClaude(): ClaudeCounts {
  return currentClaude(claudeRaw as ClaudeCounts);
}

/** The counters from the committed files. The READMEs state numbers, so a pending bench file is an error here. */
function readmeCounters(): Counters & { readonly shown: readonly Counter[] } {
  const counters = buildCounters(benchRaw as BenchFile, shownClaude(), PRICES);
  if (counters === null) throw new Error('The README numbers need bench-results.json to be ready');
  return { ...counters, shown: counters.claude === null ? [counters.o200k] : [counters.o200k, counters.claude] };
}

/** "26.5%": how much smaller `value` is than `base`. Throws when it is not smaller, so no README line can claim a saving that is not there. */
function fewer(value: number, base: number): string {
  if (value >= base) throw new Error(`Expected ${String(value)} to be under ${String(base)}`);
  return `${(Math.round(((base - value) / base) * 1000) / 10).toFixed(1)}%`;
}

/** "in 10 of 11 cases on both counters", or each counter named when they differ. */
function inCases(count: (counter: Counter) => number, o200k: Counter, claude: Counter | null): string {
  const total = String(o200k.cases.length);
  if (claude === null) return `in ${String(count(o200k))} of ${total} cases on ${o200k.name}`;
  if (count(o200k) === count(claude)) return `in ${String(count(o200k))} of ${total} cases on both counters`;
  return `in ${String(count(o200k))} of ${total} cases on ${o200k.name} and ${String(count(claude))} on Claude`;
}

/** The problem, the idea and the highlights, right under the title. */
function pitch(): string {
  const { o200k, claude } = readmeCounters();
  const open = benchTotals(o200k);
  const own = claude === null ? null : benchTotals(claude);
  const claudeLine = claude === null || own === null ? '' : ` The ${claude.label} counts show ${fewer(own.terset, own.json)} and ${fewer(own.terset, own.toon)} fewer tokens.`;
  const tokens = `- **Fewer tokens.** Over the ${String(o200k.cases.length)} benchmark cases, Terset ${DEFAULT_FORMAT} used ${fewer(open.terset, open.json)} fewer tokens than compact JSON and ${fewer(open.terset, open.toon)} fewer than the best form of TOON, another table format for prompts. These counts use the open \`${o200k.name}\` tokenizer.${claudeLine} [See the benchmark](#benchmark).`;
  return [PITCH_INTRO, [tokens, ...PITCH_HIGHLIGHTS.map((item) => `- **${item.title}** ${item.text}`)].join('\n')].join('\n\n');
}

/** One honest line per alternative, with the counts that back it. */
function compare(): string {
  const { o200k, claude } = readmeCounters();
  const open = benchTotals(o200k);
  const toonWins = (counter: Counter): number => counter.cases.filter((row) => row.toon < row.terset).length;
  // Only CSV that reads back to the same data counts, as in the benchmark's CSV lines.
  const csvWins = (counter: Counter): number => counter.cases.filter((row) => row.csv !== null && row.csvExact === true && row.csv < row.terset).length;
  return [
    `- **Compact JSON** is the baseline here. Terset is smaller ${inCases(underJson, o200k, claude)}.`,
    `- **TOON** is another table format for prompts. Terset is smaller ${inCases(underToon, o200k, claude)}. TOON's best form is smaller in ${String(toonWins(o200k))} on ${o200k.name}${claude === null ? '' : ` and ${String(toonWins(claude))} on Claude`}, all listed in the benchmark below. ${COMPARE_TOON_SHAPE}`,
    `- **CSV** needs no rules line. Where it reads back to the same data, it is smaller than Terset ${inCases(csvWins, o200k, claude)}. ${COMPARE_CSV}`,
    `- **YAML and pretty JSON** are easy for people to read and cost the most in total here. Over all ${String(o200k.cases.length)} cases on ${o200k.name}, Terset is ${fewer(open.terset, open.yaml)} smaller than YAML and ${fewer(open.terset, open.jsonPretty)} smaller than pretty JSON.`,
  ].join('\n');
}

/** The totals table at the top of the Benchmark section. The full ledger follows it. */
function benchSummary(): string {
  const { o200k, claude, shown } = readmeCounters();
  const totals = shown.map((counter) => benchTotals(counter));
  const rows: readonly (readonly [name: string, key: keyof ReturnType<typeof benchTotals>])[] = [
    ['Terset', 'terset'],
    ['TOON best', 'toon'],
    ['Compact JSON', 'json'],
    ['YAML', 'yaml'],
    ['Pretty JSON', 'jsonPretty'],
  ];
  return [
    `Total tokens over all ${String(o200k.cases.length)} cases. Lower is better. Terset counts include its rules line. ${TOON_BEST_NOTE}`,
    readmeTable(
      ['Format', ...shown.map((counter) => (counter.id === 'o200k' ? counter.name : counter.label))],
      rows.map(([name, key]) => [name, ...totals.map((total) => formatCount(total[key]))]),
    ),
    shown.map((counter) => `- ${counterLosses(counter)}`).join('\n'),
    `${claude === null ? `Counts use Terset ${DEFAULT_FORMAT}.` : bothCountsFormat(claude)} Open the section below for every case, the input cost and the method.`,
  ].join('\n\n');
}

function readmeTable(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.map((cell) => cell.replace('−', '-')).join(' | ')} |`;
  return [line(head), `|${head.map(() => '---').join('|')}|`, ...rows.map(line)].join('\n');
}

function benchDetails(): string {
  const bench = benchRaw as BenchFile;
  if (bench.status !== 'ready') throw new Error('The README benchmark details need bench-results.json to be ready');
  const counters = readmeCounters();
  const { shown } = counters;
  const bullets = (lines: readonly string[]): string => lines.map((line) => `- ${line}`).join('\n');
  const caseHead = ['Case', 'Terset', 'Compact JSON', 'YAML', 'TOON best', 'Terset vs compact JSON'];
  const caseSections = shown.flatMap((counter) => {
    const rows = [...benchTableRows(counter), benchTotalsRow(counter)].map(
      ([name, terset, json, , yaml, toon, , vsJson]) => [name, terset, json, yaml, toon, vsJson],
    );
    return [`### ${counter.id === 'o200k' ? counter.name : counter.label}`, readmeTable(caseHead, rows), caseSummary(counter), totalsNote(counter)];
  });
  const costSections = [...shown].reverse().flatMap((counter) => [
    `${counter.price.model} at ${priceLine(counter.price)}, on the ${counter.id === 'o200k' ? '`o200k_base`' : counter.name} counts:`,
    readmeTable(COST_TABLE_HEAD, [...costTableRows(counter), costTotalsRow(counter)]),
  ]);
  return [
    '<details>\n<summary>Every case, the input cost and the method</summary>',
    ...caseSections,
    '### Input cost at list price',
    'Input cost for 1,000 requests of each case, in US dollars. Input tokens only, at the list price on the day it was read. It is not a bill.',
    ...costSections,
    'How it was measured:',
    bullets([`The \`o200k_base\` counts use Terset ${DEFAULT_FORMAT} and run locally.`, ...benchmarkMethod(bench, shownClaude()).slice(1)]),
    'How the cost was worked out:',
    bullets(costMethod(counters, PRICES.readOn)),
    'Where Terset does not win:',
    bullets(benchmarkKeepElse(bench, counters)),
    sweepReadmeLine(SWEEP, bench),
    `Token counts say nothing about answer quality. Terset is about fewer tokens. Other tokenizers and models will give other counts. See the [full benchmark](${SITE_URL}/benchmark) for pretty JSON and CSV counts.`,
    '</details>',
    // Only a run in the default format shows its table. Older runs stay in the archive.
    ...(isCurrentFormat(ACCURACY.tersetFormat) ? [accuracyReadmeBlock(ACCURACY)] : []),
    ARCHIVE_NOTE,
  ].join('\n\n');
}

/** Short answers to the questions a new reader asks first. */
function faq(): string {
  // Only a run in the default format answers here. Until it lands, the answer says so and points to the archive.
  const accuracy = isCurrentFormat(ACCURACY.tersetFormat)
    ? `**Does it change answer accuracy?** ${accuracyComparison(ACCURACY)} ${accuracyOverlapLine(ACCURACY)} See [answer accuracy](${SITE_URL}/benchmark#accuracy).`
    : `**Does it change answer accuracy?** The answer-accuracy run for Terset ${DEFAULT_FORMAT} is not published yet. Token counts say nothing about answers. Runs in earlier formats, with every answer, are in [bench/published/](${PUBLISHED_RUNS_URL}).`;
  const tsv = `**What does it add over TSV?** ${tsvSizeNote(benchRaw as BenchFile, true)} ${TSV_ADDS}`;
  const structured = `${FAQ_STRUCTURED} ${writeProfileFewerLine(WRITE_PROFILE_RUN)} See [Writing records](${SITE_URL}/benchmark#${WRITE_PROFILE_ANCHOR}).`;
  return [FAQ_STABLE, accuracy, tsv, structured, FAQ_RULES, FAQ_NAME].join('\n\n');
}

function whenNot(): string {
  return WHEN_NOT.map((item) => `- **${item.title}** ${item.text}`).join('\n');
}

function agents(id: ReadmeId): string {
  const installed = {
    root: [],
    js: ['The package ships the skill at `node_modules/@stackdeck/terset/SKILL.md`.', ''],
    py: ['The `terset` package ships `SKILL.md`. Find it with `importlib.resources.files("terset") / "SKILL.md"`.', ''],
  };
  const lines = RAW_FILES.map((file) => `- [terset.dev${file.path}](${rawUrl(file.path)}): ${file.about}`);
  return [
    ...installed[id],
    'Plain text files an agent can fetch without running a page. Every page on terset.dev links all of them in its footer, and llms.txt and llms-full.txt in its head.',
    '',
    ...lines,
    '',
    `To teach a coding agent Terset, paste the prompt at [terset.dev/agents](${SITE_URL}/agents) into its instructions.`,
  ].join('\n');
}

/** The blocks one README carries, rendered from the source. `text` gives the README's own headings for its contents list. */
export function expectedBlocks(id: AnyReadmeId, text: string): Partial<Record<BlockName, string>> {
  if (id === 'rs') return { 'rust-benchmarks': rustBenchmarksBlock() };
  const shared = {
    pitch: pitch(),
    quick: quick(id),
    contents: contents(h2Headings(text)),
    'see-it': seeIt(),
    compare: compare(),
    'how-it-works': howItWorks(id),
    'bench-summary': benchSummary(),
    'bench-details': benchDetails(),
    'when-not': whenNot(),
    faq: faq(),
    reference: README_REFERENCE,
    implementations: implementationsMarkdown(),
    agents: agents(id),
  };
  if (id === 'root') return { ...shared, install: install('js'), use: use('js'), 'install-py': install('py'), 'use-py': use('py', true), rust: rustReadmeSection(), go: goReadmeSection() };
  return { ...shared, header: header(id), install: install(id), use: use(id) };
}

/** A marker block. The body may be empty, so a new block can start as an empty pair. */
const BLOCK = /<!-- docs:([a-z-]+) -->\n(?:([\s\S]*?)\n)?<!-- \/docs:\1 -->/gu;

/** Every marker block in a README, by name. */
export function readBlocks(text: string): Map<string, string> {
  return new Map([...text.matchAll(BLOCK)].map((match) => [match[1] ?? '', match[2] ?? '']));
}

/** Rewrites every expected block in a README. A missing or unknown marker is an error. */
export function writeBlocks(id: AnyReadmeId, text: string): string {
  const expected = expectedBlocks(id, text);
  const found = readBlocks(text);
  for (const name of Object.keys(expected)) {
    if (!found.has(name)) throw new Error(`${ALL_README_FILES[id]} has no <!-- docs:${name} --> block`);
  }
  for (const name of found.keys()) {
    if (!(name in expected)) throw new Error(`${ALL_README_FILES[id]} has an unknown docs block "${name}"`);
  }
  return text.replace(BLOCK, (_match, name: BlockName) => `<!-- docs:${name} -->\n${expected[name] ?? ''}\n<!-- /docs:${name} -->`);
}

/** The body of each h2 section, by heading, for comparing two READMEs. */
export function sections(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const parts = text.split(/^## /mu).slice(1);
  for (const part of parts) {
    const newline = part.indexOf('\n');
    out.set(part.slice(0, newline).trim(), part.slice(newline + 1).trim());
  }
  return out;
}
