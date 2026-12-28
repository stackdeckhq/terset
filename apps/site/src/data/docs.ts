// The one source for the reference docs. The /docs page, /docs.md and the
// shared blocks in the three READMEs all render from this file and
// docs-api.ts. scripts/update-readmes.ts writes the README blocks, and
// docs.test.ts fails when a README drifts or an example's output changes.
// Inline text may use `code`, **bold** and [links](https://terset.dev).
import type { JsonRoot } from '../lib/format.ts';
import { GO_INSTALL, GO_LANG_NOTES, GO_PUBLIC_EXPORTS, GO_QUICK_START } from './docs-go.ts';
import { RUST_INSTALL, RUST_LANG_NOTES, RUST_QUICK_START } from './docs-rust.ts';
import { CRATE_NAME, CRATES_URL, DOCS_RS_URL, GO_MODULE_PATH, GO_PKG_URL, GO_REPO_URL, INSTALL_COMMANDS, NPM_URL, PACKAGE_MANAGERS, PACKAGE_NAME, PACKAGE_VERSION, PYPI_NAME, PYPI_URL, SITE_URL } from './site.ts';
import { DEFAULT_FORMAT, FIRST_PUBLISHED, FROZEN_FORMAT, PREVIOUS_FORMAT } from './versions.ts';

export const DOC_LANGS = ['js', 'py', 'rs', 'go'] as const;
export type DocLang = (typeof DOC_LANGS)[number];
export type PerLang<T> = Readonly<Record<DocLang, T>>;
export type ReadmeLang = 'js' | 'py';

/** The switch label for each language. */
export const LANG_LABELS: PerLang<string> = { js: 'JavaScript', py: 'Python', rs: 'Rust', go: 'Go' };
/** The fence tag each language's code uses. */
export const LANG_FENCE: PerLang<string> = { js: 'js', py: 'python', rs: 'rust', go: 'go' };

export const DOCS_URL = `${SITE_URL}/docs`;

/** A runnable example and the exact text it prints. A test runs every one. */
export interface CodeSample {
  readonly code: string;
  readonly output: string;
}

/** The public names that differ across packages. */
export const NAMES: PerLang<{
  readonly staticRules: string;
  readonly rulesFor: string;
  readonly encode: string;
  readonly decode: string;
  readonly rules: string;
  readonly writePrompt: string;
  readonly readRows: string;
  /** The error a rejected write-profile answer raises. */
  readonly answerError: string;
}> = {
  js: { staticRules: 'staticRules', rulesFor: 'rulesFor', encode: 'encode', decode: 'decode', rules: 'RULES', writePrompt: 'writePrompt', readRows: 'readRows', answerError: 'SyntaxError' },
  py: { staticRules: 'static_rules', rulesFor: 'rules_for', encode: 'encode', decode: 'decode', rules: 'RULES', writePrompt: 'write_prompt', readRows: 'read_rows', answerError: 'ValueError' },
  rs: { staticRules: 'static_rules', rulesFor: 'rules_for', encode: 'encode', decode: 'decode', rules: 'RULES', writePrompt: 'write_prompt', readRows: 'read_rows', answerError: 'Error' },
  go: { staticRules: 'StaticRules', rulesFor: 'RulesFor', encode: 'Encode', decode: 'Decode', rules: 'RULES', writePrompt: 'WritePrompt', readRows: 'ReadRows', answerError: '*terset.Error' },
};

// Head of the page and the READMEs

export const DOCS_TITLE = 'Terset docs';
export const DOCS_DESCRIPTION = 'Install Terset for JavaScript, Python, Rust or Go, encode your first table, read records a model writes, and look up every function, error and limit.';
export const DOCS_LEAD = 'Terset has packages for JavaScript, Python, Rust and Go that encode JSON for an LLM prompt and decode it back. This page has the install steps, a quick start, a cheat sheet and the full API.';

/** "0.x". The lines that use it say the API can still change, which holds only before 1.0. */
const PACKAGE_SERIES = ((): string => {
  const major = PACKAGE_VERSION.split('.')[0];
  if (major !== '0') throw new Error(`Package ${PACKAGE_VERSION} is past 0.x, so the lines that say the API can still change no longer hold`);
  return `${major}.x`;
})();

export const FORMAT_LINE = `The encoder writes format version ${DEFAULT_FORMAT} by default. Text written in format ${FROZEN_FORMAT} still decodes, as does every later format. For readers on 0.9.x decoders, pin format ${PREVIOUS_FORMAT} (\`encode(value, { format: "${PREVIOUS_FORMAT}" })\` in JavaScript, \`encode(value, format="${PREVIOUS_FORMAT}")\` in Python, \`FormatVersion::V${PREVIOUS_FORMAT.replace('.', '_')}\` in Rust, or \`EncodeWith(value, EncodeOptions{Format: Format${PREVIOUS_FORMAT.replace('.', '')}})\` in Go). For older readers, pin the newest format your oldest decoder supports.`;
export const VERSION_LINE = `Version ${PACKAGE_VERSION} for JavaScript, Python, Rust and Go. ${FORMAT_LINE}`;

/** The sections of /docs, in order. The page, its contents list and /docs.md share them. */
export const DOCS_SECTIONS = [
  { id: 'install', title: 'Install' },
  { id: 'quick-start', title: 'Quick start' },
  { id: 'write', title: 'Let a model write records' },
  { id: 'cheat-sheet', title: 'Cheat sheet' },
  { id: 'api', title: 'API reference' },
  { id: 'rules', title: 'Rules text' },
  { id: 'errors', title: 'Errors and limits' },
  { id: 'when-not', title: 'When not to use it' },
  { id: 'links', title: 'Links' },
] as const;
export type DocsSectionId = (typeof DOCS_SECTIONS)[number]['id'];

/** The title of one section, for headings. */
export function sectionTitle(id: DocsSectionId): string {
  return DOCS_SECTIONS.find((section) => section.id === id)?.title ?? id;
}

export const QUICK_START_INTRO = 'Encode the data and send its rules line right before it. Decode the text to check that you get the same JSON back.';
export const CHEAT_INTRO = 'Common shapes, as JSON and as the text `encode` writes for them. The Terset side is made by the encoder when the site builds. The gaps are tabs.';
export const API_INTRO = 'Every public name across all four packages. Pick a language to see its signatures, errors and examples.';
export const EXPORTS_LINE: PerLang<string> = {
  js: `\`${PACKAGE_NAME}\` exports \`encode\`, \`decode\`, \`rulesFor\`, \`staticRules\`, \`RULES\`, \`writePrompt\`, \`readRows\`, \`readRowsStream\` and the types \`JsonValue\`, \`JsonObject\`, \`JsonRoot\`, \`FormatVersion\`, \`EncodeProfile\`, \`EncodeOptions\`, \`WriteColumn\` and \`WriteOptions\`.`,
  py: '`terset` exports `encode`, `decode`, `rules_for`, `static_rules`, `RULES`, `write_prompt`, `read_rows`, `iter_rows`, the type aliases `JsonValue`, `JsonObject`, `JsonRoot`, `JsonInputValue`, `JsonInputRoot`, `EncodeProfile` and `FormatVersion`, and the `WriteColumn` typed dict.',
  rs: '`terset` exports `encode`, `encode_with`, `decode`, `rules_for`, `static_rules`, `RULES`, `write_prompt`, `read_rows`, `iter_rows`, `JsonValue`, `JsonObject`, `JsonString`, `FormatVersion`, `EncodeProfile`, `EncodeOptions`, `WriteColumn`, `WriteColumnType`, `WriteDefault`, `WriteOptions`, `RowStream`, `Error` and `ErrorKind` (plus `serde` helpers behind the `serde` feature).',
  go: `\`terset\` exports ${GO_PUBLIC_EXPORTS.map((name) => `\`${name}\``).join(', ')}.`,
};

/** The first line of each package README. */
export const OFFICIAL_LINE: Readonly<Record<ReadmeLang, string>> = {
  js: 'The official JavaScript and TypeScript package for Terset.',
  py: 'The official Python package for Terset.',
};

/** The h2 headings of both package READMEs, in order. A test checks both files. */
export const PACKAGE_README_HEADINGS: readonly string[] = [
  'See it',
  'Install',
  'Use it',
  'How it compares',
  'How it works',
  'Benchmark',
  'When not to use it',
  'FAQ',
  'Reference',
  'For agents',
  'Source',
  'License',
];

/** The README badges, each pointing at its own registry. */
export const BADGES: Readonly<Record<ReadmeLang, readonly { readonly src: string; readonly alt: string }[]>> = {
  js: [
    { src: `https://img.shields.io/npm/v/${PACKAGE_NAME}`, alt: 'npm version' },
    { src: `https://img.shields.io/npm/l/${PACKAGE_NAME}`, alt: 'license MIT' },
    { src: 'https://img.shields.io/badge/dependencies-0-brightgreen', alt: 'zero dependencies' },
    { src: `https://img.shields.io/node/v/${PACKAGE_NAME}`, alt: 'node 20 and up' },
  ],
  py: [
    { src: `https://img.shields.io/pypi/v/${PYPI_NAME}`, alt: 'PyPI version' },
    { src: `https://img.shields.io/pypi/l/${PYPI_NAME}`, alt: 'license MIT' },
    { src: 'https://img.shields.io/badge/dependencies-0-brightgreen', alt: 'zero dependencies' },
    { src: `https://img.shields.io/pypi/pyversions/${PYPI_NAME}`, alt: 'Python 3.10 and up' },
  ],
};

// 1. Install

export interface InstallInfo {
  /** Every install command, first one shown by default. */
  readonly commands: readonly { readonly label: string; readonly command: string }[];
  readonly note: string;
}

export const INSTALL: PerLang<InstallInfo> = {
  js: {
    commands: PACKAGE_MANAGERS.map((name) => ({ label: name, command: INSTALL_COMMANDS[name] })),
    note: 'Zero dependencies. Node 20 and up. Types are included.',
  },
  py: {
    commands: [{ label: 'pip', command: `pip install ${PYPI_NAME}` }],
    note: 'Zero dependencies. Python 3.10 and up. Type hints are included.',
  },
  rs: RUST_INSTALL,
  go: GO_INSTALL,
};

/** Each language's package name and its registry page. */
export const PACKAGE_NAMES: PerLang<string> = { js: PACKAGE_NAME, py: PYPI_NAME, rs: CRATE_NAME, go: GO_MODULE_PATH };
export const REGISTRY_URLS: PerLang<string> = { js: NPM_URL, py: PYPI_URL, rs: CRATES_URL, go: GO_PKG_URL };

export interface Implementation {
  readonly language: string;
  readonly packageName: string;
  readonly href: string;
  /** The first install line. */
  readonly install: string;
}

function implementation(lang: DocLang): Implementation {
  const install = INSTALL[lang].commands[0]?.command;
  if (install === undefined) throw new Error(`${LANG_LABELS[lang]} has no install command`);
  return { language: LANG_LABELS[lang], packageName: PACKAGE_NAMES[lang], href: REGISTRY_URLS[lang], install };
}

/** One install command and registry link per official package. */
export const IMPLEMENTATIONS: readonly Implementation[] = DOC_LANGS.map(implementation);

export const IMPLEMENTATIONS_CAPTION = 'Implementations';
export const IMPLEMENTATIONS_HEAD: readonly string[] = ['Language', 'Package', 'Install', 'Conformance'];
export const IMPLEMENTATIONS_ROWS: readonly (readonly string[])[] = IMPLEMENTATIONS.map((row) => [row.language, `[${row.packageName}](${row.href})`, `\`${row.install}\``, `Passes the ${DEFAULT_FORMAT} suite`]);

export const IMPLEMENTATIONS_NOTE = `All four packages also run the shared suites for earlier formats. See [versions and conformance suites](${SITE_URL}/format#versions).`;

/** The list as Markdown, for /docs.md and the READMEs. */
export function implementationsMarkdown(): string {
  const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  return [[line(IMPLEMENTATIONS_HEAD), line(IMPLEMENTATIONS_HEAD.map(() => '---')), ...IMPLEMENTATIONS_ROWS.map(line)].join('\n'), IMPLEMENTATIONS_NOTE].join('\n\n');
}

// 2. Quick start

export const QUICK_START: PerLang<CodeSample & { readonly filename: string }> = {
  js: {
    filename: 'example.mjs',
    code: `import { rulesFor, decode, encode } from "${PACKAGE_NAME}";

/** @type {import("${PACKAGE_NAME}").JsonRoot} */
const data = {
  team: "core",
  users: [
    { id: "u1", name: "Ada", role: "admin" },
    { id: "u2", name: "Ben", role: "ops" },
    { id: "u3", name: "Chen" },
  ],
};

const text = encode(data);

// One text: send its rules line right before the data.
const messages = [
  { role: "system", content: "You read Terset data." },
  { role: "user", content: \`Which users have no role?\\n\\n\${rulesFor(text)}\\n\${text}\` },
];

console.log(text);
console.log(JSON.stringify(decode(text)) === JSON.stringify(data)); // true`,
    output: 'team: core\nusers[3]:\nid\tname\trole\nu1\tAda\tadmin\nu2\tBen\tops\nu3\tChen\t\ntrue',
  },
  py: {
    filename: 'example.py',
    code: `from terset import JsonRoot, decode, encode, rules_for

data: JsonRoot = {
    "team": "core",
    "users": [
        {"id": "u1", "name": "Ada", "role": "admin"},
        {"id": "u2", "name": "Ben", "role": "ops"},
        {"id": "u3", "name": "Chen"},
    ],
}

text = encode(data)

# One text: send its rules line right before the data.
messages = [
    {"role": "system", "content": "You read Terset data."},
    {"role": "user", "content": f"Which users have no role?\\n\\n{rules_for(text)}\\n{text}"},
]

print(text)
print(decode(text) == data)  # True`,
    output: 'team: core\nusers[3]:\nid\tname\trole\nu1\tAda\tadmin\nu2\tBen\tops\nu3\tChen\t\nTrue',
  },
  rs: RUST_QUICK_START,
  go: GO_QUICK_START,
};

export function quickStartCommand(lang: DocLang): string {
  const commands: PerLang<string> = { js: `node ${QUICK_START.js.filename}`, py: `python3 ${QUICK_START.py.filename}`, rs: 'cargo run', go: 'go run main.go' };
  return commands[lang];
}

/** The three steps under the quick start, with each language's names. */
export function quickStartSteps(lang: DocLang): readonly string[] {
  const name = NAMES[lang];
  return [
    `\`${name.encode}(value)\` turns a JSON object or array into Terset text.`,
    `Send \`${name.rulesFor}(text)\` right before the data. For a cached system prompt, call \`${name.staticRules}\` once with the same encoder options.`,
    `\`${name.decode}(text)\` gives back the same value. For records a model writes, use \`${name.writePrompt}\` and \`${name.readRows}\`.`,
  ];
}

export const NEVER_BY_HAND = 'Never write Terset by hand. Use the package encoder (`Encode` in Go, `encode` elsewhere).';

/** The few lines where each language behaves its own way. */
export const LANG_NOTES: PerLang<readonly string[]> = {
  js: [
    '`"compact"` is the default. Try `encode(value, { profile: "readable" })` when your model struggles with compressed tables. It keeps repeated values explicit and can use more tokens. Compare both on your own questions. Use `format` alone to pin a wire version.',
    `On Node.js 20 or later, pipe JSON through \`cat records.json | npx ${PACKAGE_NAME} > records.terset\`. Decode it with \`npx ${PACKAGE_NAME} -d records.terset\`. Keep final tabs and newlines intact because they can mark absent cells.`,
    `For a prompt, run \`npx ${PACKAGE_NAME} --rules records.json\`. This adds reading rules when needed. Leave off \`--rules\` for files you plan to decode.`,
    `Terset ships as an ES module. In a CommonJS project, use \`await import("${PACKAGE_NAME}")\` inside an async function.`,
    '`decode` and `rulesFor` throw `SyntaxError` on any text they reject, and `TypeError` when the input is not a string.',
    'Values must be plain objects, arrays and JSON scalars. Class instances, symbol keys and sparse arrays throw `TypeError`.',
    'Numbers are JavaScript numbers. Numeric `-0`, `NaN` and infinities throw `TypeError`.',
  ],
  py: [
    '`"compact"` is the default. Try `encode(value, profile="readable")` when your model struggles with compressed tables. It keeps repeated values explicit and can use more tokens. Compare both on your own questions. Use `format` alone to pin a wire version.',
    '`decode` and `rules_for` raise `ValueError` on any text they reject, and `TypeError` when the input is not a string.',
    'Numbers follow JavaScript, so `1.0` writes as `1`. Decoded whole numbers within `[-2**53, 2**53]` become `int`. Others become `float`.',
    'An `int` that a binary64 float cannot hold exactly, such as `9007199254740993`, raises `TypeError` instead of rounding.',
    'Numeric `-0`, `nan`, infinities, cycles and types other than `dict`, `list`, `str`, numbers, `bool` and `None` raise `TypeError`.',
    'Dictionary order is kept, with array-index keys such as `"2"` and `"10"` first, in numeric order, as in JavaScript.',
    '`encode` takes the read-only `JsonInputRoot` type, so type checkers accept narrower `dict` and `list` types. At run time, every container must be a built-in `dict` or `list`. A tuple, another mapping or a subclass raises `TypeError`. `decode` returns `JsonRoot`. The package ships `py.typed`.',
  ],
  rs: RUST_LANG_NOTES,
  go: GO_LANG_NOTES,
};

// 3. Cheat sheet. The Terset side is encoded at build time by scripts/samples-build.ts.

export interface CheatInput {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  /** The input. generate-samples.ts encodes it into src/generated/samples.json. */
  readonly value: JsonRoot;
}

export const CHEAT_SHEET: readonly CheatInput[] = [
  {
    id: 'uniform',
    title: 'Uniform rows',
    about: 'A root list of records becomes `[N]`, one header and one row per record.',
    value: [
      { id: 'a1', name: 'Ada', age: 36 },
      { id: 'b2', name: 'Ben', age: 41 },
      { id: 'c3', name: 'Chen', age: 29 },
    ],
  },
  {
    id: 'uneven',
    title: 'Uneven rows',
    about: 'A sparse field can stay in a column. An empty cell means the field is absent. A table can also put sparse fields after the columns as `name=value` cells.',
    value: {
      users: [
        { id: 'u1', name: 'Ada', role: 'admin' },
        { id: 'u2', name: 'Ben' },
        { id: 'u3', name: 'Chen', role: 'ops', team: 'core' },
      ],
    },
  },
  {
    id: 'breaks',
    title: 'Break rows',
    about: 'A short break row can list all its fields as `name=value`. The break shares `index`, so index cells carry that label. Every filled `seq` cell holds a number, so those cells carry a label too. The first column stays unlabeled. The header drops `pause` because only the break uses it and the break still has fewer cells than the header.',
    value: {
      log: [
        { ref: 'a', seq: 1, index: 1, note: 'index=9' },
        { pause: 1, index: 2 },
        { ref: 'b', seq: 2, index: 3, note: 'clear' },
      ],
    },
  },
  {
    id: 'nested',
    title: 'Nested objects',
    about: 'When at least two rows contain an object with the same ordered keys, those keys can become dotted columns. Rows without the object leave those cells empty.',
    value: {
      orders: [
        { id: 'o1', ship: { city: 'Lisbon', zip: '1100' } },
        { id: 'o2', ship: { city: 'Porto', zip: '4000' } },
        { id: 'o3', ship: { city: 'Braga', zip: '4700' } },
      ],
    },
  },
  {
    id: 'keyed',
    title: 'Keyed map',
    about: 'A map of records can become `name{N}`. The `@key` column holds each key.',
    value: {
      servers: {
        web: { cpu: 2, ram: 4, zone: 'eu' },
        db: { cpu: 8, ram: 32, zone: 'eu' },
        cache: { cpu: 1, ram: 2, zone: 'us' },
      },
    },
  },
  {
    id: 'path',
    title: 'Path entries',
    about: 'A slash separates nested keys, so `forecast/hours` is the list `hours` inside `forecast`. The encoder uses paths when the whole document saves at least 256 UTF-8 bytes over writing it without paths.',
    value: {
      forecast: {
        hours: [
          { time: '06:00', temperature: 11, humidity: 82, windSpeed: 9, windDirection: 'NW', precipitation: 0 },
          { time: '09:00', temperature: 14, humidity: 74, windSpeed: 12, windDirection: 'NW', precipitation: 0 },
          { time: '12:00', temperature: 18, humidity: 61, windSpeed: 15, windDirection: 'W', precipitation: 0 },
          { time: '15:00', temperature: 19, humidity: 58, windSpeed: 17, windDirection: 'W', precipitation: 0.2 },
          { time: '18:00', temperature: 16, humidity: 67, windSpeed: 11, windDirection: 'SW', precipitation: 1.4 },
          { time: '21:00', temperature: 13, humidity: 79, windSpeed: 8, windDirection: 'SW', precipitation: 0.6 },
        ],
      },
    },
  },
  {
    id: 'scalars',
    title: 'Scalars and escaping',
    about: 'Text that looks like a number, boolean or null gets JSON quotes. So do empty text and escapes.',
    value: { name: 'Ada', code: '007', count: '42', empty: '', none: null, flag: true, note: 'line\nbreak' },
  },
];

// 5. Rules

export const RULES_INTRO: readonly string[] = [
  'For one text, send `rulesFor(text)` right before the data. The data itself carries no legend.',
  '`rulesFor(text)` returns only the sentences that text needs. In Python and Rust it is `rules_for(text)`. Go uses `RulesFor(text)`. It checks the text like `decode` does, so it rejects the same input.',
  'For a shared or cached system prompt, use `staticRules()` once. For readable tables use `staticRules({ profile: "readable" })`. Match the encoder options each turn. Python and Rust call this `static_rules`. Go uses `StaticRules`. The `RULES` constant covers only legacy tables.',
];

export const RULES_PARTS: readonly { readonly when: string; readonly adds: string }[] = [
  { when: 'Any table is present', adds: 'The tables sentence.' },
  { when: 'A table cell is empty or a short break row is present', adds: 'The empty cells sentence.' },
  { when: 'A table header ends with `name=value`', adds: 'The `name=value` sentence.' },
  { when: 'A short break row lists all its fields as `name=value`', adds: 'The short row sentence.' },
  { when: 'A table cell or entry value is a quoted string', adds: 'The quotes sentence.' },
  { when: 'A table cell holds a JSON array or object', adds: 'The nested cells sentence.' },
  { when: 'A list table starts with a bare `id` header', adds: 'The `id` header sentence.' },
  { when: 'A keyed table `name{N}` is present', adds: 'The `@key` sentence.' },
  { when: 'A dotted header `a.b` is present', adds: 'The dotted header sentence.' },
  { when: 'An entry has a slash between keys, as in `a/b`', adds: 'The path entry sentence.' },
  { when: 'A filled positional cell carries its column label, as in `index=3` under `index`', adds: 'The labeled cell sentence.' },
  { when: 'A `field[]` child table is present', adds: 'The child table sentence. It is not in `RULES`.' },
  { when: 'One header has several child columns', adds: 'The child field sentence. It is not in `RULES`.' },
  { when: 'None of these', adds: 'Nothing. The rules are an empty string.' },
];

// 6. Errors and limits

export const LIMITS: readonly { readonly limit: string; readonly value: string }[] = [
  { limit: 'Root', value: 'An object or an array. A bare scalar is an error.' },
  { limit: 'JSON depth', value: '500 levels at most.' },
  { limit: 'Dotted header path', value: '8 segments at most. Anything deeper stays JSON inside the cell.' },
  { limit: 'Slash-separated entry path', value: '8 segments at most. Deeper fields stay in the last entry value.' },
  { limit: 'Table size', value: 'A regular table needs at least two records. A shared child header can describe one record.' },
  { limit: 'Numbers', value: 'Finite, and not negative zero.' },
  { limit: 'Python integers', value: 'Exactly representable as a binary64 float.' },
];

export const ERROR_KINDS: readonly { readonly call: string; readonly js: string; readonly py: string; readonly rs: string; readonly go: string }[] = [
  { call: 'encode with data that is not JSON', js: '`TypeError`', py: '`TypeError`', rs: '`Err(Error)` (`InvalidInput`)', go: '`ErrInvalidInput`' },
  { call: 'decode or the rules call with rejected text', js: '`SyntaxError`', py: '`ValueError`', rs: '`Err(Error)` (`Syntax`)', go: '`ErrSyntax`' },
  { call: 'decode or the rules call with a value that is not a string', js: '`TypeError`', py: '`TypeError`', rs: 'Compile error (`&str`)', go: 'Compile error (`string`)' },
  { call: 'the write profile calls with bad columns, or a rejected or non-string answer', js: '`SyntaxError`', py: '`ValueError`', rs: '`Err(Error)` (`InvalidColumn` / `WriteProfile`)', go: '`ErrInvalidColumn` / `ErrWriteProfile`' },
];

export const ERROR_MESSAGES: readonly { readonly message: string; readonly cause: string }[] = [
  { message: 'Pass either format or profile, not both.', cause: 'The call selects a profile and pins a version.' },
  { message: 'profile must be "compact" or "readable".', cause: 'The profile name is invalid.' },
  { message: 'Row count mismatch.', cause: 'A table has more or fewer rows than its count.' },
  { message: 'Wrong cell count.', cause: 'A row has more or fewer cells than its header.' },
  { message: 'Noncanonical Terset text.', cause: 'No supported format version writes the value this way.' },
  { message: 'Maximum entry path is 8 segments.', cause: 'An entry path has more than eight keys.' },
  { message: 'Maximum JSON depth is 500.', cause: 'The data nests deeper than 500 levels.' },
  { message: 'Numbers must be finite and must not be negative zero.', cause: 'A number is `NaN`, infinite or `-0`.' },
  { message: 'Cyclic JSON data.', cause: 'An object or list contains itself.' },
  { message: 'Expected Terset text.', cause: 'The input to decode is not a string.' },
];

export const DEPTH_NOTE = 'In Python, very deep data and an already deep call stack can raise `RecursionError` before the 500 level check. This depends on the stack, not the Python version.';

// 7. When not to use it. Shared word for word with both package READMEs.

export const WHEN_NOT: readonly { readonly title: string; readonly text: string }[] = [
  { title: 'No lists of records.', text: 'Small config files can stay close to compact JSON. The config example uses no rules and ties compact JSON on o200k_base.' },
  { title: 'One-row lists.', text: 'A list needs two or more objects to become a table on its own.' },
  { title: 'Mixed arrays.', text: 'A list with any item that is not an object stays JSON.' },
  { title: 'Lists inside rows.', text: 'Lists of records inside table rows can share a child header. The encoder uses child tables when they save at least 256 UTF-8 bytes. Otherwise the lists stay JSON inside their cells.' },
  { title: 'Hard limits.', text: 'The root must be an object or an array. Numeric `-0` and nesting deeper than 500 levels are explicit errors.' },
  { title: 'Channels that rewrite whitespace.', text: 'Cells are separated by tabs. If a channel turns tabs into spaces or trims tabs at the end of a line, the text can fail to decode. Pass the text through unchanged.' },
  { title: 'Model answers in other shapes.', text: 'The write profile covers flat records and one level of nested objects. For lists inside records, keyed maps, deeper nesting and columns that change type, ask the model for JSON. Do not ask a model to write full Terset tables.' },
];

// README pitch, comparison and FAQ. docs-readme.ts adds the numbers from the data files.

/** The problem and the idea, right under the README title. */
export const PITCH_INTRO =
  'Terset is a compact text format for sending lists of JSON records to a language model. JSON repeats every key in every record, and the model reads each repeat as input tokens. Terset writes the list as one table instead. The keys go in a header once, and each record becomes a row. `decode` turns the text back into the same JSON.';

/** The highlights after the numbers one. Each is a bold claim and one plain sentence. */
export const PITCH_HIGHLIGHTS: readonly { readonly title: string; readonly text: string }[] = [
  { title: 'Lossless.', text: '`decode` gives back the same JSON, key order included. The benchmark decodes every Terset output and checks it against its input before counting it.' },
  { title: 'Uneven records keep their table.', text: 'A record can skip fields and still sit in the table. A list of records inside a row can become a small table of its own.' },
  { title: 'Same text from JavaScript, Python, Rust and Go.', text: 'All four packages pass the same format tests.' },
  { title: 'Zero dependencies.', text: 'None of the packages installs anything else by default.' },
];

export const COMPARE_TOON_SHAPE = 'When records skip a field or hold a list, TOON drops its table and writes one line per field. Terset keeps the table.';

/** What CSV gives up. docs-readme.ts puts the case count where CSV is smaller in front of it. */
export const COMPARE_CSV = 'It has no types and cannot tell null, a missing field and empty text apart, so its text does not always read back to the same JSON. Nested values fit only as JSON inside a cell.';

/** The FAQ answers that need no numbers. The accuracy answer is built from the data. */
export const FAQ_STABLE = `**Is it stable?** It is a young format, first published in ${FIRST_PUBLISHED}. Text written in format ${FROZEN_FORMAT} still decodes, and so does text in every later format up to ${DEFAULT_FORMAT}. Each newer format needs a decoder at least as new. When some readers run an older package, pin \`format\` when you encode. The encoder writes format ${DEFAULT_FORMAT} by default. The rules text sent to the model may still change. The packages are at ${PACKAGE_SERIES}, so their API can still change.`;

export const FAQ_RULES = '**Do I have to explain the format to the model?** Yes, once per prompt. Send `rulesFor(text)` (`rules_for` in Python and Rust, `RulesFor` in Go) right before the data. It holds only the rules that text needs, and it is empty when the text needs none. For a cached system prompt, use `staticRules()`, `static_rules` or `StaticRules` with matching encoder options.';

/** What Terset adds over TSV. docs-readme.ts puts the TSV token counts in front of it. */
export const TSV_ADDS = 'Terset keeps types, so `42`, `"42"`, `true` and `null` stay apart. It tells an absent field, null and empty text apart. It holds nested objects and lists. Each table states its row count and the syntax is strict, so a table missing rows or a broken row fails to decode. These checks cover structure only. An edited cell that is still valid, a truncated final value that stays valid text, or fields cut from the end of the root object decode without an error. When integrity matters, check the length or add a checksum in transport. `decode` gives back the same JSON. A spec and shared format tests keep the JavaScript, Python, Rust and Go packages in step. If your rows are flat, uniform and plain text, TSV is a fine choice.';

/** Structured outputs, in fair terms. docs-readme.ts adds the measured write result after it. */
export const FAQ_STRUCTURED = '**Why not use structured outputs?** Structured outputs make a model return valid JSON that fits your schema. They are a fine choice for model answers. Terset is mainly for the data you send in, where it cuts input tokens. For answers, the write profile is an option when output tokens matter and the records fit its scope: flat records and one level of nested objects. We have not compared it with structured outputs.';

export const FAQ_NAME = '**Where does the name come from?** TERse SETs: a set of records, written tersely.';

// 8. Links

export const DOC_LINKS: readonly { readonly label: string; readonly href: string; readonly about: string }[] = [
  { label: 'Format spec', href: '/format', about: 'Every rule of the format, with examples.' },
  { label: 'Benchmark', href: '/benchmark', about: 'Token counts per case, a seed sweep, real files, the method and the limits.' },
  { label: 'Compare', href: '/compare', about: 'Terset, TOON and compact JSON on the same records, side by side.' },
  { label: 'Recipes', href: '/recipes', about: 'Examples for the AI SDK, LangChain JS and Python, the TypeScript and Go MCP SDKs, and FastMCP Python.' },
  { label: 'Real files', href: '/workload', about: `Terset ${DEFAULT_FORMAT} input tokens on two real public files, next to compact JSON and TOON.` },
  { label: 'Agents', href: '/agents', about: 'Plain files an agent can read, and a prompt to paste.' },
  { label: 'npm', href: NPM_URL, about: `The ${PACKAGE_NAME} package.` },
  { label: 'PyPI', href: PYPI_URL, about: `The ${PYPI_NAME} package.` },
  { label: 'crates.io', href: CRATES_URL, about: `The ${CRATE_NAME} Rust crate.` },
  { label: 'pkg.go.dev', href: GO_PKG_URL, about: 'Go API reference.' },
  { label: 'terset-go', href: GO_REPO_URL, about: 'Go module source.' },
  { label: 'docs.rs', href: DOCS_RS_URL, about: 'Rust API reference.' },
];

/** The short Reference section both package READMEs carry. */
export const README_REFERENCE = [
  `Every function, parameter, error and limit for JavaScript, Python, Rust and Go is at [terset.dev/docs](${DOCS_URL}) (Rust crate docs also on [docs.rs/${CRATE_NAME}](${DOCS_RS_URL}), Go docs on [pkg.go.dev](${GO_PKG_URL})).`,
  FORMAT_LINE,
  'In a child table, `field[]` marks a list column. Its shared header and child rows are indented one space deeper than the parent. A list can have up to three levels of child tables.',
  'Wide list tables can write short break rows entirely as `name=value`. A column used only by breaks drops out if every break still has fewer cells than the header. In a table with breaks, filled cells after the first column carry their column label if a break shares that column or every filled positional cell in it holds a number.',
  'For append-only logs and lazy row streams without re-encoding old rows, use `createLog`, `appendLog`, `sliceLog`, `readLog`, `logRulesFor`, `formatLogRow`, and `encodeRowsStream` (snake_case in Python and Rust, PascalCase in Go).',
].join('\n\n');
