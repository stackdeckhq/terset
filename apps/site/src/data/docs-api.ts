// The /docs page and /docs.md render the canonical API reference.
// The write profile is in SPEC.md. docs.test.ts checks the examples and
// the full export inventory against both packages.
import { PACKAGE_NAME, SITE_URL } from './site.ts';
import type { CodeSample, DocLang, PerLang } from './docs.ts';
import { RUST_API, RUST_PUBLIC_EXPORTS } from './docs-rust.ts';
import { DEFAULT_FORMAT, FORMAT_VERSIONS } from './versions.ts';

/** The write profile section of the spec on /format. A test checks the anchor exists. */
export const WRITE_PROFILE_URL = `${SITE_URL}/format#write-profile`;
const WRITE_RULES_LINK = `[write profile rules](${WRITE_PROFILE_URL})`;
/** Which column paths the write profile accepts, as both packages check them. */
const PATH_RULE = 'A path has one or two parts joined by a dot. Each part starts with a letter from A to Z in either case, `_` or `$`, and continues with those, digits or `-`.';

export interface ApiParam {
  readonly name: string;
  readonly type: string;
  readonly about: string;
}

export interface ApiError {
  readonly type: string;
  readonly when: string;
}

export interface ApiEntry {
  /** The anchor id. */
  readonly id: string;
  /** The heading, with each language's name. */
  readonly name: PerLang<string>;
  readonly summary: string;
  readonly signature: PerLang<string>;
  readonly params: PerLang<readonly ApiParam[]>;
  readonly returns: PerLang<string>;
  readonly errors: PerLang<readonly ApiError[]>;
  /** The fence tag of the JavaScript example: js, or ts when it uses types. */
  readonly jsFence: 'js' | 'ts';
  readonly example: PerLang<CodeSample>;
  /** One line on how this language differs, shown under the switch. */
  readonly differs: PerLang<string>;
}

const IMPORT = (names: string): string => `import { ${names} } from "${PACKAGE_NAME}";`;
const TABLE_TEXT = '"[2]\\nid\\tname\\na1\\tAda\\nb2\\tBen"';
const FORMAT_LITERALS = FORMAT_VERSIONS.map((version) => JSON.stringify(version));
const PROFILE_OUTPUT = 'people[4]:\nname\tcity==San Francisco\nA\nB\nC\nD\npeople[4]:\nname\tcity\nA\tSan Francisco\nB\tSan Francisco\nC\tSan Francisco\nD\tSan Francisco';
const PROFILE_OPTION = 'Use `"compact"` (default) for capable or reasoning models. Try `"readable"` for smaller or non-reasoning models. It keeps repeated values in plain tables. Simple inputs can produce identical text. A profile tracks the best format for your goal across releases. Use `format` alone to pin an exact wire version for older decoders.';
const PROFILE_ERRORS = [
  { type: 'TypeError', when: 'Pass either format or profile, not both.' },
  { type: 'TypeError', when: 'profile must be "compact" or "readable".' },
];
const FORMAT_OPTION = `Defaults to \`"${DEFAULT_FORMAT}"\`. Pass ${new Intl.ListFormat('en', { type: 'disjunction' }).format(FORMAT_VERSIONS.filter((version) => version !== DEFAULT_FORMAT).reverse().map((version) => `\`"${version}"\``))} to write an earlier format.`;
const INLINE_RULE = 'Unquoted words in {} and [] are strings; true, false, null and numbers keep their types.';

const TEXT_ERRORS: Readonly<Record<'js' | 'py', readonly ApiError[]>> = {
  js: [
    { type: 'SyntaxError', when: 'The text is not canonical Terset, for example a wrong row or cell count.' },
    { type: 'TypeError', when: 'The input is not a string.' },
  ],
  py: [
    { type: 'ValueError', when: 'The text is not canonical Terset, for example a wrong row or cell count.' },
    { type: 'TypeError', when: 'The input is not a string.' },
  ],
};

type JsPyApiEntry = {
  readonly id: keyof typeof RUST_API;
  readonly name: Readonly<Record<'js' | 'py', string>>;
  readonly summary: string;
  readonly signature: Readonly<Record<'js' | 'py', string>>;
  readonly params: Readonly<Record<'js' | 'py', readonly ApiParam[]>>;
  readonly returns: Readonly<Record<'js' | 'py', string>>;
  readonly errors: Readonly<Record<'js' | 'py', readonly ApiError[]>>;
  readonly jsFence: 'js' | 'ts';
  readonly example: Readonly<Record<'js' | 'py', CodeSample>>;
  readonly differs: Readonly<Record<'js' | 'py', string>>;
};

const TEXT_PARAM = (type: string): readonly ApiParam[] => [{ name: 'text', type, about: 'Terset text, as `encode` wrote it.' }];

const CORE_API: readonly JsPyApiEntry[] = [
  {
    id: 'encode',
    name: { js: 'encode', py: 'encode' },
    summary: 'Turns a JSON object or array into Terset text. For lists, the encoder uses a table only if the header and rows are shorter in UTF-8 bytes than compact JSON. The list check excludes the count line, so a tiny list table can be larger than compact JSON. A keyed map uses a table only if the complete named block, including the count line, is shorter in UTF-8 bytes than the field with compact JSON. Slash-separated paths must save at least 256 UTF-8 bytes over writing the document without paths. Format 1.4 checks these choices before writing break rows and column labels. Format 1.5 tries shared child tables when they save at least 256 UTF-8 bytes over 1.4. Format 1.6 adds compact column modifiers, nested flattening and trailing-tab trimming. Format 1.7 tests inline framing, ISO timestamp packing and dictionaries. It compares candidate token estimates with the fitted rules included.',
    signature: { js: 'encode(value: JsonRoot, options?: EncodeOptions): string', py: 'encode(value: JsonInputRoot) -> str\nencode(value: JsonInputRoot, *, profile: EncodeProfile) -> str\nencode(value: JsonInputRoot, *, format: FormatVersion) -> str' },
    params: {
      js: [
        { name: 'value', type: 'JsonRoot', about: 'A plain JSON object or array.' },
        { name: 'options.profile', type: 'EncodeProfile', about: PROFILE_OPTION },
        { name: 'options.format', type: 'FormatVersion', about: FORMAT_OPTION },
      ],
      py: [
        { name: 'value', type: 'JsonInputRoot', about: 'A built-in `dict` or `list` of JSON values. Every container inside it must also be a built-in `dict` or `list`.' },
        { name: 'profile', type: 'EncodeProfile', about: `Keyword only. ${PROFILE_OPTION}` },
        { name: 'format', type: 'FormatVersion', about: `Keyword only. ${FORMAT_OPTION}` },
      ],
    },
    returns: { js: '`string`: canonical Terset text.', py: '`str`: canonical Terset text.' },
    errors: {
      js: [
        { type: 'TypeError', when: 'The root is not an object or array, or a value is not JSON: a class instance, a symbol key, a sparse array or a cycle.' },
        { type: 'TypeError', when: 'A number is `NaN`, infinite or `-0`, or the data nests deeper than 500 levels.' },
        ...PROFILE_ERRORS,
        { type: 'TypeError', when: '`options` is not an object or `options.format` is outside the supported versions.' },
      ],
      py: [
        { type: 'TypeError', when: 'The root is not a `dict` or `list`, or a value is not JSON: another type such as a tuple or a `dict` subclass, a key that is not a string, or a cycle.' },
        { type: 'TypeError', when: 'A number is `nan`, infinite or `-0`, an `int` is not exact as a float, or the data nests deeper than 500 levels.' },
        ...PROFILE_ERRORS,
        { type: 'TypeError', when: '`format` is outside the supported versions or is passed by position.' },
      ],
    },
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('encode')}

const people = ["A", "B", "C", "D"].map(name => ({ name, city: "San Francisco" }));
console.log(encode({ people }, { profile: "compact" }));
console.log(encode({ people }, { profile: "readable" }));`,
        output: PROFILE_OUTPUT,
      },
      py: {
        code: `from terset import encode

people = [dict(name=name, city="San Francisco") for name in "ABCD"]
print(encode({"people": people}, profile="compact"))
print(encode({"people": people}, profile="readable"))`,
        output: PROFILE_OUTPUT,
      },
    },
    differs: {
      js: 'Only plain objects and arrays are accepted.',
      py: 'Integers that a float cannot hold exactly raise `TypeError` instead of rounding.',
    },
  },
  {
    id: 'decode',
    name: { js: 'decode', py: 'decode' },
    summary: `Turns Terset text back into the same value, key order included. It reads the canonical text from formats ${FORMAT_VERSIONS[0]} through ${FORMAT_VERSIONS.at(-1) ?? DEFAULT_FORMAT}.`,
    signature: { js: 'decode(text: string): JsonRoot', py: 'decode(text: str) -> JsonRoot' },
    params: { js: TEXT_PARAM('string'), py: TEXT_PARAM('str') },
    returns: { js: '`JsonRoot`: the object or array.', py: '`JsonRoot`: the `dict` or `list`.' },
    errors: TEXT_ERRORS,
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('decode')}

const value = decode(${TABLE_TEXT});
console.log(JSON.stringify(value));`,
        output: '[{"id":"a1","name":"Ada"},{"id":"b2","name":"Ben"}]',
      },
      py: {
        code: `from terset import decode

value = decode(${TABLE_TEXT})
print(value)`,
        output: "[{'id': 'a1', 'name': 'Ada'}, {'id': 'b2', 'name': 'Ben'}]",
      },
    },
    differs: {
      js: 'Rejected text throws `SyntaxError`.',
      py: 'Rejected text raises `ValueError`. Whole numbers within `[-2**53, 2**53]` come back as `int`.',
    },
  },
  {
    id: 'rules-for',
    name: { js: 'rulesFor', py: 'rules_for' },
    summary: 'Returns the rules sentences one text needs, to send right before that text. It checks the text like `decode` does.',
    signature: { js: 'rulesFor(text: string): string', py: 'rules_for(text: str) -> str' },
    params: { js: TEXT_PARAM('string'), py: TEXT_PARAM('str') },
    returns: { js: '`string`: only the sentences the text uses, or an empty string when none apply.', py: '`str`: only the sentences the text uses, or an empty string when none apply.' },
    errors: TEXT_ERRORS,
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('encode, rulesFor')}

const text = encode({
  servers: {
    web: { cpu: 2, zone: "eu" },
    db: { cpu: 8, zone: "eu" },
    cache: { cpu: 1, zone: "us" },
  },
});
console.log(rulesFor(text));`,
        output: INLINE_RULE,
      },
      py: {
        code: `from terset import encode, rules_for

text = encode({
    "servers": {
        "web": {"cpu": 2, "zone": "eu"},
        "db": {"cpu": 8, "zone": "eu"},
        "cache": {"cpu": 1, "zone": "us"},
    },
})
print(rules_for(text))`,
        output: INLINE_RULE,
      },
    },
    differs: {
      js: 'The name is `rulesFor`, in camel case.',
      py: 'The name is `rules_for`, in snake case.',
    },
  },
  {
    id: 'rules-constant',
    name: { js: 'RULES', py: 'RULES' },
    summary: 'The static rules text for the legacy 1.0 to 1.4 baseline. Use it alone in a shared or cached system prompt only when pinning format 1.4 or earlier; default 1.7 text (plus 1.5 child tables and 1.6 modifiers) needs rulesFor(text). It is a constant, not a function.',
    signature: { js: 'const RULES: string', py: 'RULES: str' },
    params: { js: [], py: [] },
    returns: { js: '`string`: every rules sentence except the two for child tables, the same in all three packages.', py: '`str`: every rules sentence except the two for child tables, the same in all three packages.' },
    errors: { js: [], py: [] },
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('RULES, rulesFor')}

const fitted = rulesFor(${TABLE_TEXT});
console.log(fitted.length < RULES.length); // true, one text needs fewer rules
console.log(rulesFor("name: Ada") === ""); // true, no table means no rules`,
        output: 'true\ntrue',
      },
      py: {
        code: `from terset import RULES, rules_for

fitted = rules_for(${TABLE_TEXT})
print(len(fitted) < len(RULES))  # True, one text needs fewer rules
print(rules_for("name: Ada") == "")  # True, no table means no rules`,
        output: 'True\nTrue',
      },
    },
    differs: {
      js: 'The same string as in Python and Rust.',
      py: 'The same string as in JavaScript and Rust.',
    },
  },
  {
    id: 'write-prompt',
    name: { js: 'writePrompt', py: 'write_prompt' },
    summary: 'Builds the instructions for a model that must write records, for the write profile. It lists each column with its type, asks for one tab-separated row per record and an `END_ROWS` line, and ends with the header. Send it as the system message. The profile covers flat records and one level of nested objects. For lists inside records, keyed maps, deeper nesting and columns that change type, ask the model for JSON.',
    signature: { js: 'writePrompt(columns: readonly WriteColumn[]): string', py: 'write_prompt(columns: Sequence[WriteColumn]) -> str' },
    params: {
      js: [{ name: 'columns', type: 'readonly WriteColumn[]', about: `At least one column, in the order the rows use. ${PATH_RULE}` }],
      py: [{ name: 'columns', type: 'Sequence[WriteColumn]', about: `At least one column, in the order the rows use. ${PATH_RULE}` }],
    },
    returns: { js: '`string`: the instructions, then the header line with the paths joined by tabs.', py: '`str`: the instructions, then the header line with the paths joined by tabs.' },
    errors: {
      js: [{ type: 'SyntaxError', when: 'The list is empty, or a column has a bad path or type, repeats a path, or uses one name as both a field and an object.' }],
      py: [{ type: 'ValueError', when: 'The list is empty, or a column has a bad path or type, repeats a path, or uses one name as both a field and an object.' }],
    },
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('writePrompt')}

console.log(writePrompt([
  { path: "id", type: "string" },
  { path: "qty", type: "number" },
]));`,
        output: 'Write the records in the order given. The fields in order are id (text), qty (number). A dotted name is a field inside an object.\n\nWrite one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.\nid\tqty',
      },
      py: {
        code: `from terset import write_prompt

print(write_prompt([
    {"path": "id", "type": "string"},
    {"path": "qty", "type": "number"},
]))`,
        output: 'Write the records in the order given. The fields in order are id (text), qty (number). A dotted name is a field inside an object.\n\nWrite one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.\nid\tqty',
      },
    },
    differs: {
      js: 'Bad columns throw `SyntaxError`.',
      py: 'Bad columns raise `ValueError`. The prompt is the same string as in JavaScript.',
    },
  },
  {
    id: 'read-rows',
    name: { js: 'readRows', py: 'read_rows' },
    summary: 'Reads a model answer written for the write profile into records, with the column types applied. An empty cell means the field is absent. It accepts one code fence around the answer. It rejects an answer without the `END_ROWS` line, a row with the wrong number of cells, and a cell that does not fit its type.',
    signature: { js: 'readRows(text: string, columns: readonly WriteColumn[]): JsonObject[]', py: 'read_rows(text: str, columns: Sequence[WriteColumn]) -> list[JsonObject]' },
    params: {
      js: [
        { name: 'text', type: 'string', about: 'The model answer.' },
        { name: 'columns', type: 'readonly WriteColumn[]', about: 'The same columns passed to `writePrompt`.' },
      ],
      py: [
        { name: 'text', type: 'str', about: 'The model answer.' },
        { name: 'columns', type: 'Sequence[WriteColumn]', about: 'The same columns passed to `write_prompt`.' },
      ],
    },
    returns: { js: '`JsonObject[]`: one record per row, in order.', py: '`list[JsonObject]`: one record per row, in order.' },
    errors: {
      js: [
        { type: 'SyntaxError', when: 'The columns are bad, as for `writePrompt`.' },
        { type: 'SyntaxError', when: `The answer is not a string or breaks the ${WRITE_RULES_LINK}.` },
      ],
      py: [
        { type: 'ValueError', when: 'The columns are bad, as for `write_prompt`.' },
        { type: 'ValueError', when: `The answer is not a string or breaks the ${WRITE_RULES_LINK}.` },
      ],
    },
    jsFence: 'js',
    example: {
      js: {
        code: `${IMPORT('readRows')}

const columns = [
  { path: "id", type: "string" },
  { path: "qty", type: "number" },
];
console.log(JSON.stringify(readRows("a1\\t2\\nb2\\t\\nEND_ROWS", columns)));`,
        output: '[{"id":"a1","qty":2},{"id":"b2"}]',
      },
      py: {
        code: `from terset import read_rows

columns = [
    {"path": "id", "type": "string"},
    {"path": "qty", "type": "number"},
]
print(read_rows("a1\\t2\\nb2\\t\\nEND_ROWS", columns))`,
        output: "[{'id': 'a1', 'qty': 2}, {'id': 'b2'}]",
      },
    },
    differs: {
      js: 'A rejected answer throws `SyntaxError`, even when it is not a string.',
      py: 'A rejected answer raises `ValueError`, even when it is not a string. Whole numbers within `[-2**53, 2**53]` come back as `int`, whatever their spelling. Other numbers come back as `float`.',
    },
  },
  {
    id: 'types',
    name: { js: 'Types', py: 'Types' },
    summary: 'Type names for JSON data, for code that builds or reads values.',
    signature: {
      js: `type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
type JsonObject = { [key: string]: JsonValue };
type JsonRoot = JsonObject | JsonValue[];
type FormatVersion = ${FORMAT_LITERALS.join(' | ')};
type EncodeProfile = "compact" | "readable";
type EncodeOptions = { format?: FormatVersion; profile?: EncodeProfile };
type WriteColumn = { readonly path: string; readonly type: "string" | "number" | "boolean" };`,
      py: `JsonValue = None | bool | int | float | str | list[JsonValue] | dict[str, JsonValue]
JsonObject = dict[str, JsonValue]
JsonRoot = JsonObject | list[JsonValue]
JsonInputValue = None | bool | int | float | str | Sequence[JsonInputValue] | Mapping[str, JsonInputValue]
JsonInputRoot = Mapping[str, JsonInputValue] | Sequence[JsonInputValue]
FormatVersion = Literal[${FORMAT_LITERALS.join(', ')}]
EncodeProfile = Literal["compact", "readable"]
class WriteColumn(TypedDict):
    path: str
    type: Literal["string", "number", "boolean"]`,
    },
    params: { js: [], py: [] },
    returns: { js: 'Types only. Nothing exists at run time.', py: 'Type aliases and the `WriteColumn` typed dict, importable at run time.' },
    errors: { js: [], py: [] },
    jsFence: 'ts',
    example: {
      js: {
        code: `${IMPORT('encode')}
import type { JsonRoot } from "${PACKAGE_NAME}";

const data: JsonRoot = { team: "core", size: 3 };
console.log(encode(data));`,
        output: 'team: core\nsize: 3',
      },
      py: {
        code: `from terset import JsonRoot, encode

data: JsonRoot = {"team": "core", "size": 3}
print(encode(data))`,
        output: 'team: core\nsize: 3',
      },
    },
    differs: {
      js: 'Six types, imported with `import type`.',
      py: 'Two more aliases, `JsonInputValue` and `JsonInputRoot`, use read-only `Mapping` and `Sequence` so type checkers accept narrower `dict` and `list` types. At run time, `encode` accepts only built-in `dict` and `list`. A tuple, another mapping or a subclass raises `TypeError`.',
    },
  },
];

export const API: readonly ApiEntry[] = CORE_API.map((entry): ApiEntry => {
  const rs = RUST_API[entry.id];
  return {
    id: entry.id,
    name: { ...entry.name, rs: rs.name },
    summary: entry.summary,
    signature: { ...entry.signature, rs: rs.signature },
    params: { ...entry.params, rs: rs.params },
    returns: { ...entry.returns, rs: rs.returns },
    errors: { ...entry.errors, rs: rs.errors },
    jsFence: entry.jsFence,
    example: { ...entry.example, rs: rs.example },
    differs: { ...entry.differs, rs: rs.differs },
  };
});

/** Every name each package exports. */
export const PUBLIC_EXPORTS: PerLang<readonly string[]> = {
  js: [
    'encode', 'decode', 'rulesFor', 'RULES', 'JsonValue', 'JsonObject', 'JsonRoot',
    'FormatVersion', 'EncodeProfile', 'EncodeOptions', 'writePrompt', 'readRows', 'readRowsStream',
    'WriteColumn', 'WriteOptions',
    'LogError', 'appendLog', 'createLog', 'encodeRowsAsyncStream', 'encodeRowsStream',
    'formatLogRow', 'logRulesFor', 'readLog', 'sliceLog',
    'Log', 'LogColumn', 'LogErrorCode', 'LogOptions', 'LogSlice',
  ],
  py: [
    'encode', 'decode', 'rules_for', 'RULES', 'JsonValue', 'JsonObject', 'JsonRoot',
    'JsonInputValue', 'JsonInputRoot', 'FormatVersion', 'EncodeProfile', 'write_prompt', 'read_rows',
    'iter_rows', 'WriteColumn',
    'Log', 'LogError', 'LogOptions', 'append_log', 'create_log', 'encode_rows_stream',
    'format_log_row', 'log_rules_for', 'read_log', 'slice_log',
  ],
  rs: RUST_PUBLIC_EXPORTS,
};

/** The fence tag for one entry's example in one language. */
export function exampleFence(entry: ApiEntry, lang: DocLang): string {
  if (lang === 'rs') return 'rust';
  return lang === 'py' ? 'python' : entry.jsFence;
}
