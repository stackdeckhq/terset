// Rust crate documentation entries for /docs and /docs.md.
// Kept in its own module so docs.ts and docs-api.ts stay under the line limit.
import { CRATE_NAME, SITE_URL } from './site.ts';
import type { ApiError, ApiParam } from './docs-api.ts';
import type { CodeSample, InstallInfo } from './docs.ts';

const WRITE_RULES_LINK = `[write profile rules](${SITE_URL}/format#write-profile)`;
const PATH_RULE = 'A path has one or two parts joined by a dot. Each part starts with a letter from A to Z in either case, `_` or `$`, and continues with those, digits or `-`.';

export const RUST_INSTALL: InstallInfo = {
  commands: [{ label: 'cargo', command: `cargo add ${CRATE_NAME}` }],
  note: 'Zero runtime dependencies by default. Rust 1.80 and up. Enable the optional `serde` feature for `serde_json` helpers.',
};

export const RUST_QUICK_START: CodeSample & { readonly filename: string } = {
  filename: 'src/main.rs',
  code: `use terset::{decode, encode, rules_for, JsonValue};

fn main() -> Result<(), terset::Error> {
    let data = JsonValue::parse_json(
        r#"{"team":"core","users":[{"id":"u1","name":"Ada","role":"admin"},{"id":"u2","name":"Ben","role":"ops"},{"id":"u3","name":"Chen"}]}"#,
    )?;

    let text = encode(&data)?;
    // One text: send its rules line right before the data.
    let _prompt = format!("Which users have no role?\\n\\n{}\\n{}", rules_for(&text)?, text);

    println!("{text}");
    println!("{}", decode(&text)? == data); // true
    Ok(())
}`,
  output: 'team: core\nusers[3]:\nid\tname\trole\nu1\tAda\tadmin\nu2\tBen\tops\nu3\tChen\t\ntrue',
};

export const RUST_LANG_NOTES: readonly string[] = [
  'Default features use only the Rust standard library with zero runtime dependencies. Add `--features serde` for `serde_json::Value` and `Serialize`/`Deserialize` helpers.',
  'All fallible calls return `Result<_, terset::Error>`. Inspect `err.kind()` (`ErrorKind`) or `err.message()` to handle errors.',
  '`JsonObject` preserves insertion order and places array-index keys such as `"2"` and `"10"` first in numeric order, matching JavaScript and Python.',
  'Numbers follow JSON/IEEE-754 binary64 rules: `NaN`, infinities and `-0.0` return `Err` with `ErrorKind::InvalidInput`.',
];

export const RUST_WRITE_SAMPLE: CodeSample = {
  code: `use terset::{read_rows, write_prompt, JsonValue, WriteColumn, WriteColumnType};

fn main() -> Result<(), terset::Error> {
    let columns = [
        WriteColumn::new("id", WriteColumnType::String),
        WriteColumn::new("qty", WriteColumnType::Number),
        WriteColumn::new("address.city", WriteColumnType::String),
    ];

    // Send this as the system message. The source text goes in the user message.
    let _prompt = write_prompt(&columns, None)?;

    // A model answer: one row per record, then END_ROWS. The second record has no city.
    let answer = "a1\\t2\\tLisbon\\nb2\\t5\\t\\nEND_ROWS";
    let rows = read_rows(answer, &columns, None)?;
    let array = JsonValue::Array(rows.into_iter().map(JsonValue::Object).collect());
    println!("{}", array.to_compact_json());
    Ok(())
}`,
  output: '[{"id":"a1","qty":2,"address":{"city":"Lisbon"}},{"id":"b2","qty":5}]',
};

export interface RustApiSlice {
  readonly name: string;
  readonly signature: string;
  readonly params: readonly ApiParam[];
  readonly returns: string;
  readonly errors: readonly ApiError[];
  readonly example: CodeSample;
  readonly differs: string;
}

const RUST_TEXT_ERRORS: readonly ApiError[] = [
  { type: 'Error (Syntax)', when: 'The text is not canonical Terset, for example a wrong row or cell count.' },
  { type: 'Error (DepthLimit)', when: 'The decoded value nests deeper than 500 levels.' },
];

export const RUST_API = {
  encode: {
    name: 'encode',
    signature: 'pub fn encode(value: &JsonValue) -> Result<String, Error>\npub fn encode_with(value: &JsonValue, options: EncodeOptions) -> Result<String, Error>',
    params: [
      { name: 'value', type: '&JsonValue', about: 'A `JsonValue::Object` or `JsonValue::Array` root.' },
      { name: 'EncodeOptions::with_profile', type: 'EncodeProfile', about: '`Compact` is the default. Try `Readable` when your model struggles with compressed tables. It keeps repeated values explicit and can use more tokens. Compare both on your own questions. Profiles follow that goal across releases. Use `with_format` to pin a wire version for older decoders.' },
      { name: 'options.format', type: 'FormatVersion', about: 'For `encode_with`. Defaults to `FormatVersion::V1_7`. Pass `V1_6` through `V1_0` for an earlier format.' },
    ],
    returns: '`Result<String, Error>`: canonical Terset text.',
    errors: [
      { type: 'Error (InvalidInput)', when: 'The root is a scalar, or a number is `NaN`, infinite or `-0.0`.' },
      { type: 'Error (DepthLimit)', when: 'The data nests deeper than 500 levels.' },
    ],
    example: {
      code: `use terset::{encode, JsonValue};

let value = JsonValue::parse_json(r#"[{"id":"a1","name":"Ada"},{"id":"b2","name":"Ben"}]"#)?;
println!("{}", encode(&value)?);`,
      output: '[2]\nid\tname\na1\tAda\nb2\tBen',
    },
    differs: 'Use `encode_with` to pin an older `FormatVersion`, or `to_string` with `--features serde` to encode any `Serialize` type directly.',
  },
  decode: {
    name: 'decode',
    signature: 'pub fn decode(text: &str) -> Result<JsonValue, Error>',
    params: [{ name: 'text', type: '&str', about: 'Terset text, as `encode` wrote it.' }],
    returns: '`Result<JsonValue, Error>`: the decoded `JsonValue::Object` or `JsonValue::Array`.',
    errors: RUST_TEXT_ERRORS,
    example: {
      code: `use terset::decode;

let value = decode("[2]\\nid\\tname\\na1\\tAda\\nb2\\tBen")?;
println!("{}", value.to_compact_json());`,
      output: '[{"id":"a1","name":"Ada"},{"id":"b2","name":"Ben"}]',
    },
    differs: 'Returns `Result<JsonValue, Error>` with `ErrorKind::Syntax` on rejected text. With `--features serde`, `from_str::<T>` deserializes directly into structs.',
  },
  'rules-for': {
    name: 'rules_for',
    signature: 'pub fn rules_for(text: &str) -> Result<String, Error>',
    params: [{ name: 'text', type: '&str', about: 'Terset text, as `encode` wrote it.' }],
    returns: '`Result<String, Error>`: only the rules sentences the text uses, or an empty string when none apply.',
    errors: RUST_TEXT_ERRORS,
    example: {
      code: `use terset::{encode, rules_for, JsonValue};

let data = JsonValue::parse_json(
    r#"{"servers":{"web":{"cpu":2,"zone":"eu"},"db":{"cpu":8,"zone":"eu"},"cache":{"cpu":1,"zone":"us"}}}"#,
)?;
let text = encode(&data)?;
println!("{}", rules_for(&text)?);`,
      output: "Tables use tab-separated headers and rows. name{N} has N entries; the @key column holds each entry's key and is not a field.",
    },
    differs: 'Named `rules_for` in snake case and returns `Result<String, Error>`.',
  },
  'encode-with-rules': {
    name: 'encode_with_rules',
    signature: 'pub fn encode_with_rules(value: &JsonValue, options: EncodeOptions) -> Result<EncodedWithRules, Error>\npub struct EncodedWithRules { pub text: String, pub rules: String }',
    params: [
      { name: 'value', type: '&JsonValue', about: 'A `JsonValue::Object` or `JsonValue::Array` root.' },
      { name: 'options', type: 'EncodeOptions', about: 'The same options as `encode_with`.' },
    ],
    returns: '`Result<EncodedWithRules, Error>`: `text` matches `encode_with` and `rules` matches `rules_for` on that text, in one pass.',
    errors: [
      { type: 'Error (InvalidInput)', when: 'The same cases as `encode`.' },
      { type: 'Error (DepthLimit)', when: 'The data nests deeper than 500 levels.' },
    ],
    example: {
      code: `use terset::{encode_with_rules, EncodeOptions, JsonValue};

let value = JsonValue::parse_json(r#"[{"id":"a1","name":"Ada"},{"id":"b2","name":"Ben"}]"#)?;
let encoded = encode_with_rules(&value, EncodeOptions::default())?;
println!("{}", encoded.rules);
println!("{}", encoded.text);`,
      output: 'Tables use tab-separated headers and rows. A leading bare id header marks string IDs.\n[2]\nid\tname\na1\tAda\nb2\tBen',
    },
    differs: 'Takes an explicit `EncodeOptions` and returns `Result<EncodedWithRules, Error>`.',
  },
  'static-rules': {
    name: 'static_rules',
    signature: "pub fn static_rules(options: EncodeOptions) -> &'static str",
    params: [{ name: 'options', type: 'EncodeOptions', about: 'Match the options used for `encode_with`.' }],
    returns: 'A reusable static string slice.',
    errors: [],
    example: {
      code: `use terset::{static_rules, EncodeOptions, EncodeProfile};

let system = static_rules(EncodeOptions::default());
let readable = static_rules(EncodeOptions::with_profile(EncodeProfile::Readable));
println!("{} {}", system.contains("@dict"), readable.contains("@dict"));`,
      output: 'true false',
    },
    differs: 'Pass an explicit `EncodeOptions` value.',
  },
  'rules-constant': {
    name: 'RULES',
    signature: 'pub const RULES: &str',
    params: [],
    returns: '`&str`: legacy rules without child tables or compact syntax, identical across JavaScript, Python and Rust.',
    errors: [],
    example: {
      code: `use terset::{rules_for, RULES};

let fitted = rules_for("[2]\\nid\\tname\\na1\\tAda\\nb2\\tBen")?;
println!("{}", fitted.len() < RULES.len()); // true
println!("{}", rules_for("name: Ada")?.is_empty()); // true`,
      output: 'true\ntrue',
    },
    differs: 'A `&str` constant identical to the JavaScript and Python strings.',
  },
  'write-prompt': {
    name: 'write_prompt',
    signature: 'pub fn write_prompt(columns: &[WriteColumn], options: Option<&WriteOptions>) -> Result<String, Error>',
    params: [
      { name: 'columns', type: '&[WriteColumn]', about: `At least one column, in row order. ${PATH_RULE}` },
      { name: 'options', type: 'Option<&WriteOptions>', about: 'Pass `None` for defaults, or compact options such as `short_booleans` and `trim_trailing_tabs`.' },
    ],
    returns: '`Result<String, Error>`: the instructions followed by the tab-separated header line.',
    errors: [{ type: 'Error (InvalidColumn)', when: 'The slice is empty, or a column has a bad path, repeats a path, or conflicts with an object prefix.' }],
    example: {
      code: `use terset::{write_prompt, WriteColumn, WriteColumnType};

let cols = [
    WriteColumn::new("id", WriteColumnType::String),
    WriteColumn::new("qty", WriteColumnType::Number),
];
println!("{}", write_prompt(&cols, None)?);`,
      output: 'Write the records in the order given. The fields in order are id (text), qty (number). A dotted name is a field inside an object.\n\nWrite one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.\nid\tqty',
    },
    differs: 'Accepts `Option<&WriteOptions>` as a second parameter and returns `Err(Error)` with `ErrorKind::InvalidColumn` on invalid columns.',
  },
  'read-rows': {
    name: 'read_rows',
    signature: 'pub fn read_rows(text: &str, columns: &[WriteColumn], options: Option<&WriteOptions>) -> Result<Vec<JsonObject>, Error>',
    params: [
      { name: 'text', type: '&str', about: 'The model answer.' },
      { name: 'columns', type: '&[WriteColumn]', about: 'The same columns passed to `write_prompt`.' },
      { name: 'options', type: 'Option<&WriteOptions>', about: 'The same `WriteOptions` passed to `write_prompt`, or `None`.' },
    ],
    returns: '`Result<Vec<JsonObject>, Error>`: one record per row, in order. Use `iter_rows` to stream rows incrementally.',
    errors: [
      { type: 'Error (InvalidColumn)', when: 'The columns are invalid, as for `write_prompt`.' },
      { type: 'Error (WriteProfile)', when: `The answer breaks the ${WRITE_RULES_LINK}.` },
    ],
    example: {
      code: `use terset::{read_rows, JsonValue, WriteColumn, WriteColumnType};

let cols = [
    WriteColumn::new("id", WriteColumnType::String),
    WriteColumn::new("qty", WriteColumnType::Number),
];
let rows = read_rows("a1\\t2\\nb2\\t\\nEND_ROWS", &cols, None)?;
let arr = JsonValue::Array(rows.into_iter().map(JsonValue::Object).collect());
println!("{}", arr.to_compact_json());`,
      output: '[{"id":"a1","qty":2},{"id":"b2"}]',
    },
    differs: '`iter_rows` rows are provisional until EOF confirms the end marker and any closing fence. Stage with `let staged = iter_rows(chunks, &cols, None)?.collect::<Result<Vec<_>, _>>()?;`, validate app fields, then commit. Discard staged rows on error. Truncation returns `Error` with `ErrorKind::WriteProfile`.',
  },
  'format-log-row': {
    name: 'format_log_row',
    signature: 'pub fn format_log_row(columns: &[LogColumn], record: &JsonValue, options: Option<&LogOptions>) -> Result<String, LogError>',
    params: [],
    returns: 'One row without a newline.',
    errors: [{ type: 'LogError', when: 'Invalid schema or record.' }],
    example: {
      code: `use terset::{create_log, read_log, format_log_row, JsonValue, LogColumn, WriteColumnType};

let text = create_log(&[LogColumn::new("sku", WriteColumnType::String)], None)?;
let log = read_log(&text)?;
let row = JsonValue::parse_json(r#"{"sku":"ABC"}"#)?;
let line = format_log_row(&log.columns, &row, Some(&log.options))? + "\\n";
println!("{line:?}");`,
      output: '"ABC\\n"',
    },
    differs: '`append_log` revalidates the full log on each call. Use it for small or untrusted files. After `read_log`, append each `format_log_row` line to a trusted file in O(1) time relative to prior rows.',
  },
  types: {
    name: 'Types',
    signature: `pub enum JsonValue { Null, Bool(bool), Number(f64), String(JsonString), Array(Vec<JsonValue>), Object(JsonObject) }
pub enum FormatVersion { V1_0, V1_1, V1_2, V1_3, V1_4, V1_5, V1_6, V1_7 }
pub enum EncodeProfile { Compact, Readable }
pub struct EncodeOptions { pub format: FormatVersion }
pub enum WriteColumnType { String, Number, Boolean }
pub struct WriteColumn { ... }
pub struct WriteOptions { ... }
pub struct Error { ... }`,
    params: [],
    returns: 'Zero-dependency owned Rust types exported at the crate root.',
    errors: [],
    example: {
      code: `use terset::{encode_with, EncodeOptions, EncodeProfile, JsonValue};

let data = JsonValue::parse_json(r#"{"team":"core","size":3}"#)?;
println!("{}", encode_with(&data, EncodeOptions::with_profile(EncodeProfile::Readable))?);`,
      output: 'team: core\nsize: 3',
    },
    differs: 'No runtime dependencies by default. Enable `features = ["serde"]` for `encode_serde`, `decode_serde`, `to_string`, `to_string_with` and `from_str`.',
  },
} as const satisfies Record<string, RustApiSlice>;

export const RUST_PUBLIC_EXPORTS: readonly string[] = [
  'RULES',
  'decode',
  'encode',
  'encode_with',
  'encode_with_rules',
  'rules_for',
  'static_rules',
  'EncodeOptions',
  'EncodeProfile',
  'EncodedWithRules',
  'FormatVersion',
  'Error',
  'ErrorKind',
  'JsonObject',
  'JsonString',
  'JsonValue',
  'iter_rows',
  'read_rows',
  'write_prompt',
  'RowStream',
  'WriteColumn',
  'WriteColumnType',
  'WriteDefault',
  'WriteOptions',
  'append_log',
  'create_log',
  'encode_rows_stream',
  'format_log_row',
  'log_rules_for',
  'read_log',
  'slice_log',
  'Log',
  'LogColumn',
  'LogError',
  'LogInput',
  'LogOptions',
  'LogSlice',
];
