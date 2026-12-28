// The format versions the packages read and write, the conformance suite for each, and
// the worked example /format opens with. The default version, the read-back and the
// rejected spelling come from the real encoder and decoder when this module loads, and it
// throws when one stops holding. versions.test.ts checks the rest against both packages'
// source, the suite manifests, SPEC.md and a run of the Python package.
import { decode, encode } from '../lib/format.ts';
import type { FormatVersion, JsonObject } from '../lib/format.ts';
import { parseMarkdown, withoutTitle } from '../lib/markdown.ts';
import type { Doc } from '../lib/markdown.ts';
import { CHILD_EXAMPLE } from './samples.ts';
import { PACKAGE_VERSION, REPO_URL } from './site.ts';
import { WORKED_EXAMPLE } from './worked-example.ts';

/** Published format versions, oldest first. */
export const FORMAT_VERSIONS = ['1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7'] as const satisfies readonly FormatVersion[];
type PublishedFormatVersion = (typeof FORMAT_VERSIONS)[number];

/** The version whose texts can no longer change. SPEC.md "Stability" freezes it. */
export const FROZEN_FORMAT: FormatVersion = '1.0';

/** When the first package release went out: v0.2.0 was tagged on 2026-11-13. */
export const FIRST_PUBLISHED = 'November 2026';

/** The versions as a list for prose. */
export const VERSIONS_TEXT = new Intl.ListFormat('en').format(FORMAT_VERSIONS);

/** The version `encode` writes with no option. Throws unless exactly one version gives that text for `input`. */
function defaultFormat(input: JsonObject): PublishedFormatVersion {
  const text = encode(input);
  const matches = FORMAT_VERSIONS.filter((version) => encode(input, { format: version }) === text);
  const [only] = matches;
  if (matches.length !== 1 || only === undefined) throw new Error(`Expected one format version to give the default text, found ${String(matches.length)}`);
  return only;
}

/** Throws unless the text of every version decodes back to `input`, key order included. */
function checkReadBack(input: JsonObject): void {
  const json = JSON.stringify(input);
  for (const version of FORMAT_VERSIONS) {
    if (JSON.stringify(decode(encode(input, { format: version }))) !== json) throw new Error(`Format ${version} text no longer decodes back to its input`);
  }
}

export interface ConformanceSuite {
  readonly version: FormatVersion;
  /** The folder from the repository root, with a trailing slash. */
  readonly path: string;
  readonly url: string;
}

function suite(version: FormatVersion, path: string): ConformanceSuite {
  return { version, path, url: `${REPO_URL}/tree/main/${path.replace(/\/$/u, '')}` };
}

/** One shared suite per format version, in FORMAT_VERSIONS order. */
export const CONFORMANCE_SUITES: readonly ConformanceSuite[] = [
  suite('1.0', 'conformance/'), suite('1.1', 'conformance/1.1/'),
  suite('1.2', 'conformance/1.2/'), suite('1.3', 'conformance/1.3/'),
  suite('1.4', 'conformance/1.4/'), suite('1.5', 'conformance/1.5/'),
  suite('1.6', 'conformance/1.6/'), suite('1.7', 'conformance/1.7/'),
];

/** A second spelling of the same value, and the error `decode` throws for it. */
export interface Rejection {
  /** The line as `encode` writes it. */
  readonly line: string;
  /** The same line with its text in quotes it does not need. */
  readonly spelled: string;
  /** The whole text with that one line changed. */
  readonly text: string;
  readonly message: string;
}

/** Quotes the text value of root field `key`. Throws when encode does not write that field as plain text, or when decode accepts the result. */
function quotedSpelling(input: JsonObject, terset: string, key: string): Rejection {
  const value = input[key];
  if (typeof value !== 'string') throw new Error(`The rejected spelling needs a text field ${key}`);
  const line = `${key}: ${value}`;
  if (!terset.split('\n').includes(line)) throw new Error(`encode no longer writes "${line}" as its own line`);
  const spelled = `${key}: ${JSON.stringify(value)}`;
  const text = terset.replace(line, spelled);
  try {
    decode(text);
  } catch (error) {
    if (error instanceof SyntaxError) return { line, spelled, text, message: error.message };
    throw error;
  }
  throw new Error(`decode accepts "${spelled}", so it is not a rejected spelling`);
}

export interface FormatExample {
  readonly input: JsonObject;
  /** The input as compact JSON. */
  readonly json: string;
  readonly terset: string;
  readonly rejection: Rejection;
}

function buildFormatExample(input: JsonObject): FormatExample {
  checkReadBack(input);
  const terset = encode(input);
  return { input, json: JSON.stringify(input), terset, rejection: quotedSpelling(input, terset, 'team') };
}

/** The same input as the worked example on /benchmark and in the READMEs. */
export const FORMAT_EXAMPLE: FormatExample = buildFormatExample(WORKED_EXAMPLE.input);

const PATH_PROBE = { a: { rows: Array.from({ length: 44 }, () => ({ v: 1 })) } };
const BREAK_PROBE = { schedule: [
  { time: 9, room: 'Oak', index: 1, session: 'Maps' },
  { index: 2 },
  { time: 12, room: 'Pine', index: 3, session: 'Skies' },
] };
const CHILD_PROBE = { orders: [
  { lines: Array.from({ length: 8 }, (_, value) => ({ purchase_order_reference_for_audit: value })) },
  { lines: [] },
] };
const ISO_PROBE = { stamps: [
  { at: '2026-04-01T10:20:30.101Z', n: 1 },
  { at: '2026-04-17T03:45:12.909Z', n: 4 },
  { at: '2026-04-05T21:11:58.304Z', n: 9 },
  { at: '2026-04-29T08:02:44.715Z', n: 16 },
  { at: '2026-04-12T15:39:07.228Z', n: 25 },
  { at: '2026-04-23T19:54:21.662Z', n: 36 },
  { at: '2026-04-08T06:18:33.540Z', n: 49 },
  { at: '2026-04-19T14:27:49.883Z', n: 64 },
] };
const DEFAULT_PUBLISHED = defaultFormat({ ...FORMAT_EXAMPLE.input, ...PATH_PROBE, ...BREAK_PROBE, ...CHILD_PROBE, ...ISO_PROBE });
export const DEFAULT_FORMAT: FormatVersion = DEFAULT_PUBLISHED;

/** The format before the default, for readers on an older package. */
export const PREVIOUS_FORMAT: FormatVersion = ((): FormatVersion => {
  const previous = FORMAT_VERSIONS[FORMAT_VERSIONS.indexOf(DEFAULT_PUBLISHED) - 1];
  if (previous === undefined) throw new Error('The default format has no earlier version');
  return previous;
})();

/** The first package version that reads the default format. versions.test.ts checks it against CHANGELOG.md. */
export const DEFAULT_FORMAT_SINCE = '0.10.0';

/**
 * True when a results file used the default format. Live pages show a results file only then;
 * older runs stay in bench/published/. check-current-format.ts fails the build on any other.
 */
export function isCurrentFormat(version: string): boolean {
  return version === DEFAULT_FORMAT;
}

/** Where older runs, in earlier formats, are kept. */
export const PUBLISHED_RUNS_URL = `${REPO_URL}/tree/main/bench/published`;

/** The one line a live page gives older runs, in Markdown. */
export const ARCHIVE_NOTE = `Every number here uses Terset ${DEFAULT_FORMAT}. Older runs in earlier formats stay in [bench/published/](${PUBLISHED_RUNS_URL}).`;

/** The tag on a result from an earlier format. Throws for the default format, which is not earlier. */
export function earlierRunsTag(version: FormatVersion): string {
  if (version === DEFAULT_FORMAT) throw new Error(`Format ${version} is the default, not an earlier format`);
  return `Earlier runs, Terset ${version}`;
}

/** The bytes child tables must save before the encoder writes them. versions.test.ts checks it against both packages. */
export const CHILD_MARGIN_BYTES = 256;

/** When lists inside rows stay JSON. */
export const CHILD_MARGIN_LINE = `Lists of records inside rows stay JSON unless child tables save at least ${String(CHILD_MARGIN_BYTES)} UTF-8 bytes.`;

/** The caveat for readers on an older package, with the option that keeps them working. */
export const OLD_READER_LINE = `Decoders older than ${DEFAULT_FORMAT_SINCE} reject format ${DEFAULT_FORMAT} syntax. Pin format "${PREVIOUS_FORMAT}" for 0.9.x readers, or the newest format your oldest decoder supports.`;

const VERSION_STATUS: Readonly<Record<(typeof FORMAT_VERSIONS)[number], string>> = {
  '1.0': 'The first version. Later versions do not change what its text means.',
  '1.1': 'Adds named cells for fields only some rows have.',
  '1.2': 'Adds slash-separated keys when they save at least 256 UTF-8 bytes.',
  '1.3': 'Keeps sparse fields in columns when that saves space.',
  '1.4': 'Writes short break rows as name=value cells in wide tables, and labels some columns.',
  '1.5': `Adds child tables for lists inside rows when they save at least ${String(CHILD_MARGIN_BYTES)} UTF-8 bytes.`,
  '1.6': 'Adds column constants, sequences, string templates, defaults, nullable and sparse nested flattening, and trailing-tab trimming.',
  '1.7': 'The default. Adds inline framing, ISO timestamp digit packing, a document dictionary, majority-only defaults and token-aware candidate selection.',
};

function suiteFor(version: FormatVersion): ConformanceSuite {
  const found = CONFORMANCE_SUITES.find((item) => item.version === version);
  if (found === undefined) throw new Error(`Format ${version} has no conformance suite`);
  return found;
}

const fence = (lang: string, text: string): string => `\`\`\`${lang}\n${text}\n\`\`\``;

function versionsMarkdown(): string {
  const rows = [...FORMAT_VERSIONS].reverse().map((version) => {
    const { path, url } = suiteFor(version);
    return `| ${version} | ${VERSION_STATUS[version]} | [${path}](${url}) |`;
  });
  return [
    '## Versions',
    ['| Format | Status | Conformance suite |', '| --- | --- | --- |', ...rows].join('\n'),
    `Packages ${PACKAGE_VERSION}, for JavaScript, Python, Rust and Go. All four read ${VERSIONS_TEXT} text.`,
  ].join('\n\n');
}

function exampleMarkdown(example: FormatExample): string {
  const { rejection } = example;
  return [
    '## Worked example',
    'JSON in:',
    fence('json', example.json),
    'Terset out (the gaps are tabs):',
    fence('terset', example.terset),
    `Quotes spell the same value a second way: \`${rejection.spelled}\` in place of \`${rejection.line}\`. That is not the text \`encode\` writes, so \`decode\` rejects it:`,
    fence('text', `SyntaxError: ${rejection.message}`),
    'Each format version has one canonical text per value.',
    'An empty cell means the field is absent. In a document that clears the path byte margin, `a/b: 1` means `{"a":{"b":1}}`.',
  ].join('\n\n');
}

export interface ChildExample {
  /** The input as compact JSON. */
  readonly json: string;
  /** The default text, with child tables. */
  readonly terset: string;
  /** The same input in the format before the default, where the lists stay JSON cells. */
  readonly previous: string;
}

const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;

/** Throws unless the default text uses a child header and both texts decode back to `input`. */
function buildChildExample(input: JsonObject): ChildExample {
  const json = JSON.stringify(input);
  const terset = encode(input);
  const previous = encode(input, { format: '1.4' });
  if (!/\[\]$/mu.test(terset)) throw new Error('The child table example no longer writes a child header');
  for (const text of [terset, previous]) if (JSON.stringify(decode(text)) !== json) throw new Error('The child table example no longer decodes back to its input');
  return { json, terset, previous };
}

export const CHILD_TABLE_EXAMPLE: ChildExample = buildChildExample(CHILD_EXAMPLE);

/** One line of byte counts for the child table example. */
export function childBytesLine(example: ChildExample): string {
  return `Compact JSON: ${String(utf8Bytes(example.json))} bytes. Format 1.4: ${String(utf8Bytes(example.previous))}. Format ${DEFAULT_FORMAT}: ${String(utf8Bytes(example.terset))}.`;
}

function childMarkdown(example: ChildExample): string {
  return [
    '## Child tables',
    'JSON in:',
    fence('json', example.json),
    'Terset out. `lines[]` marks the list column. Its rows sit one space deeper:',
    fence('terset', example.terset),
    childBytesLine(example),
    OLD_READER_LINE,
  ].join('\n\n');
}

/** The Versions, Worked example and Child tables sections, as Markdown. */
export const FORMAT_INTRO = [versionsMarkdown(), exampleMarkdown(FORMAT_EXAMPLE), childMarkdown(CHILD_TABLE_EXAMPLE)].join('\n\n');

/** The /format page body: the spec's opening, then FORMAT_INTRO, then the spec's sections. /spec.md keeps the spec alone. */
export function formatDoc(spec: string): Doc {
  const body = withoutTitle(spec);
  const first = body.indexOf('\n## ');
  if (first < 0) throw new Error('The spec has no section heading to put the versions before');
  return parseMarkdown(`${body.slice(0, first)}\n\n${FORMAT_INTRO}\n${body.slice(first)}`);
}
