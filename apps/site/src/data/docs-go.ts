// Go module documentation for /docs, /docs.md and the root README.
import type { CodeSample, InstallInfo } from './docs.ts';
import type { LanguageApiSlice } from './docs-api.ts';
import { GO_MODULE_PATH } from './site.ts';
import { FORMAT_VERSIONS } from './versions.ts';

export const GO_INSTALL: InstallInfo = {
  commands: [{ label: 'go', command: `go get ${GO_MODULE_PATH}` }],
  note: 'Go 1.22 and up. Zero runtime dependencies. Run the command inside a Go module.',
};

export const GO_QUICK_START: CodeSample & { readonly filename: string } = {
  filename: 'main.go',
  code: `package main

import (
    "fmt"
    "log"

    terset "${GO_MODULE_PATH}"
)

func main() {
    raw := []byte(\`{"team":"core","users":[{"id":"u1","name":"Ada","role":"admin"},{"id":"u2","name":"Ben","role":"ops"},{"id":"u3","name":"Chen"}]}\`)
    data, err := terset.ParseJSON(raw)
    if err != nil { log.Fatal(err) }
    text, err := terset.Encode(data)
    if err != nil { log.Fatal(err) }
    rules, err := terset.RulesFor(text)
    if err != nil { log.Fatal(err) }

    // Send the question, fitted rules and data together in the user message.
    prompt := "Which users have no role?\\n\\n" + rules + "\\n" + text
    _ = prompt

    decoded, err := terset.Decode(text)
    if err != nil { log.Fatal(err) }
    fmt.Println(text)
    fmt.Println(decoded.Equal(data))
}`,
  output: 'team: core\nusers[3]:\nid\tname\trole\nu1\tAda\tadmin\nu2\tBen\tops\nu3\tChen\t\ntrue',
};

export const GO_LANG_NOTES: readonly string[] = [
  'Import the module as `terset`. Check each error before using the result. Use `errors.As` to inspect the `Kind` of a `*terset.Error`.',
  'Use `ParseJSON` to keep object member order in a `Value`. Use `EncodeJSON` and `DecodeJSON` to work directly with JSON.',
  'For Go structs and slices, use `Marshal` and `Unmarshal`. Use `EncodeWith` for a specific format or the readable profile.',
];

const columns = `columns := []terset.WriteColumn{
        {Path: "id", Type: terset.ColumnString},
        {Path: "qty", Type: terset.ColumnNumber},
        {Path: "address.city", Type: terset.ColumnString},
    }`;
export const GO_WRITE_SAMPLE: CodeSample = {
  code: `package main

import (
    "fmt"
    "log"

    terset "${GO_MODULE_PATH}"
)

func main() {
    ${columns}
    prompt, err := terset.WritePrompt(columns, nil)
    if err != nil { log.Fatal(err) }
    _ = prompt // Send as the system message, with the source in the user message.

    answer := "a1\\t2\\tLisbon\\nb2\\t5\\t\\nEND_ROWS"
    rows, err := terset.ReadRows(answer, columns, nil)
    if err != nil { log.Fatal(err) }
    values := make([]terset.Value, len(rows))
    for i, row := range rows { values[i] = terset.ObjectValue(row) }
    result, err := terset.Array(values...).ToCompactJSON()
    if err != nil { log.Fatal(err) }
    fmt.Println(result)
}`,
  output: '[{"id":"a1","qty":2,"address":{"city":"Lisbon"}},{"id":"b2","qty":5}]',
};

const types = [
  'Value', 'ValueKind', 'Object', 'Member', 'FormatVersion', 'EncodeProfile', 'EncodeOptions',
  'EncodedWithRules', 'WriteColumn', 'WriteColumnType', 'WriteOptions', 'RowScanner', 'Error',
  'ErrorKind', 'Log', 'LogColumn', 'LogOptions', 'LogSlice', 'LogSliceKind', 'LogError', 'LogErrorCode',
];
export const GO_PUBLIC_EXPORTS: readonly string[] = [
  'Encode', 'EncodeWith', 'EncodeWithRules', 'Decode', 'RulesFor', 'StaticRules', 'RULES',
  'ParseJSON', 'EncodeJSON', 'EncodeJSONWithRules', 'DecodeJSON', 'Marshal', 'MarshalWithRules', 'Unmarshal', 'WritePrompt', 'ReadRows', 'NewRowScanner',
  'CreateLog', 'ReadLog', 'AppendLog', 'AppendLogAnswer', 'SliceLog', 'LogRulesFor', 'FormatLogRow', 'EncodeRowsStream',
  'StaticRulesWith', 'BoolPtr', 'NewObject', 'Null', 'Bool', 'Number', 'String', 'Array', 'ObjectValue',
  'KindNull', 'KindBool', 'KindNumber', 'KindString', 'KindArray', 'KindObject',
  'LogErrEmpty', 'LogErrLineEnding', 'LogErrUnterminated', 'LogErrHeader', 'LogErrSchema', 'LogErrWidth',
  'LogErrCell', 'LogErrCanonical', 'LogErrRecord', 'LogErrAnswer', 'LogErrArgument',
  ...types, ...FORMAT_VERSIONS.map((version) => `Format${version.replace('.', '')}`),
  'ProfileCompact', 'ProfileReadable', 'ColumnString', 'ColumnNumber', 'ColumnBoolean',
  'SliceHead', 'SliceTail', 'SliceRange', 'ErrInvalidInput', 'ErrSyntax', 'ErrDepthLimit', 'ErrInvalidColumn', 'ErrWriteProfile',
];

const value = { name: 'value', type: 'Value', about: 'An object or array root.' };
const options = { name: 'options', type: 'EncodeOptions', about: 'Match the format or profile used by the encoder.' };
const text = { name: 'text', type: 'string', about: 'Canonical Terset text.' };
const schema = { name: 'columns', type: '[]WriteColumn', about: 'Ordered field paths and cell types.' };
const writeOptions = { name: 'options', type: '*WriteOptions', about: 'Pass `nil` for defaults. Match the prompt and answer settings.' };
const depth = { type: 'ErrDepthLimit', when: 'Nesting exceeds 500 levels.' };
const inputErrors = [{ type: 'ErrInvalidInput', when: 'The root or a value is invalid.' }, depth];
const textErrors = [{ type: 'ErrSyntax', when: 'The text is not canonical Terset.' }, depth];
const columnError = { type: 'ErrInvalidColumn', when: 'A column path or type is invalid.' };

export const GO_API = {
  encode: {
    name: 'Encode',
    signature: 'func Encode(value Value) (string, error)\nfunc EncodeWith(value Value, options EncodeOptions) (string, error)',
    params: [value, options],
    returns: 'Canonical Terset text.',
    errors: inputErrors,
    example: {
      code: `data, err := terset.ParseJSON([]byte(\`{"team":"core"}\`))
if err != nil { log.Fatal(err) }
text, err := terset.Encode(data)
if err != nil { log.Fatal(err) }
fmt.Println(text)`,
      output: 'team: core',
    },
    differs: 'Use `EncodeWith` for explicit options. `ProfileCompact` is the default. `ProfileReadable` keeps repeated values explicit.',
  },
  decode: {
    name: 'Decode',
    signature: 'func Decode(text string) (Value, error)',
    params: [text],
    returns: 'The original object or array as a `Value`.',
    errors: textErrors,
    example: { code: '_, err := terset.Decode("team: core")\nfmt.Println(err == nil)', output: 'true' },
    differs: 'Use `Unmarshal` to fill a Go value or `DecodeJSON` for JSON output.',
  },
  'rules-for': {
    name: 'RulesFor',
    signature: 'func RulesFor(text string) (string, error)',
    params: [text],
    returns: 'Only the rules this text needs. An empty string means no rules are needed.',
    errors: textErrors,
    example: { code: 'rules, err := terset.RulesFor("team: core")\nif err != nil { log.Fatal(err) }\nfmt.Printf("%q\\n", rules)', output: '""' },
    differs: 'Check the error before prepending nonempty rules to the data.',
  },
  'encode-with-rules': {
    name: 'EncodeWithRules',
    signature: 'func EncodeWithRules(value Value, options EncodeOptions) (EncodedWithRules, error)\nfunc MarshalWithRules(v any, options ...EncodeOptions) (EncodedWithRules, error)\nfunc EncodeJSONWithRules(data []byte, options ...EncodeOptions) (EncodedWithRules, error)',
    params: [value, options],
    returns: 'The encoded text and its fitted rules in one pass.',
    errors: inputErrors,
    example: {
      code: 'data, err := terset.Decode("team: core")\nif err != nil { log.Fatal(err) }\nresult, err := terset.EncodeWithRules(data, terset.EncodeOptions{})\nif err != nil { log.Fatal(err) }\nfmt.Println(result.Text)',
      output: 'team: core',
    },
    differs: 'Read `Text` and `Rules` from the returned `EncodedWithRules`.',
  },
  'static-rules': {
    name: 'StaticRules',
    signature: 'func StaticRules(options EncodeOptions) string\nfunc StaticRulesWith(options EncodeOptions) (string, error)',
    params: [options],
    returns: 'Reusable rules for a cached system prompt. `StaticRules` returns an empty string for invalid options.',
    errors: [{ type: 'ErrInvalidInput', when: '`StaticRulesWith` receives invalid or conflicting options.' }],
    example: { code: 'system := terset.StaticRules(terset.EncodeOptions{})\nfmt.Println(len(system) > 0)', output: 'true' },
    differs: 'Use the same `EncodeOptions` for every result that shares these rules. Use `StaticRulesWith` to check options for errors.',
  },
  'rules-constant': {
    name: 'RULES',
    signature: 'const RULES string',
    params: [],
    returns: 'Legacy rules without child tables or compact syntax.',
    errors: [],
    example: { code: 'fmt.Println(len(terset.RULES) > 0)', output: 'true' },
    differs: 'For current text use `RulesFor` or `StaticRules`.',
  },
  'write-prompt': {
    name: 'WritePrompt',
    signature: 'func WritePrompt(columns []WriteColumn, options *WriteOptions) (string, error)',
    params: [schema, writeOptions],
    returns: 'System instructions and a header for the model.',
    errors: [columnError],
    example: { code: `${columns}\nprompt, err := terset.WritePrompt(columns, nil)\nif err != nil { log.Fatal(err) }\nfmt.Println(len(prompt) > 0)`, output: 'true' },
    differs: 'Choose `ColumnString`, `ColumnNumber` or `ColumnBoolean` for each path.',
  },
  'read-rows': {
    name: 'ReadRows',
    signature: 'func ReadRows(answer string, columns []WriteColumn, options *WriteOptions) ([]*Object, error)\nfunc NewRowScanner(reader io.Reader, columns []WriteColumn, options *WriteOptions) (*RowScanner, error)',
    params: [{ name: 'reader', type: 'io.Reader', about: 'Streaming answer for `NewRowScanner`.' }, { name: 'answer', type: 'string', about: 'Rows followed by `END_ROWS`.' }, schema, writeOptions],
    returns: 'Validated records. Use a `RowScanner` to read incrementally.',
    errors: [columnError, { type: 'ErrWriteProfile', when: 'The answer is malformed or truncated.' }],
    example: GO_WRITE_SAMPLE,
    differs: 'With `NewRowScanner`, stage each `Row()` while `Next()` succeeds. Rows are provisional until EOF. Check `Err()` and validate application fields before committing. Discard staged rows on failure.',
  },
  'format-log-row': {
    name: 'FormatLogRow',
    signature: 'func FormatLogRow(columns []LogColumn, record Value, options *LogOptions) (string, error)',
    params: [
      { name: 'columns', type: '[]LogColumn', about: 'The validated log schema.' },
      { name: 'record', type: 'Value', about: 'One new record.' },
      { name: 'options', type: '*LogOptions', about: 'The original log settings.' },
    ],
    returns: 'One row without a trailing newline.',
    errors: [{ type: 'LogError', when: 'The schema or record is invalid.' }],
    example: {
      code: `columns := []terset.LogColumn{{Path: "sku", Type: terset.ColumnString}}
header, err := terset.CreateLog(columns, nil)
if err != nil { log.Fatal(err) }
logData, err := terset.ReadLog(header)
if err != nil { log.Fatal(err) }
record, err := terset.Decode("sku: ABC")
if err != nil { log.Fatal(err) }
line, err := terset.FormatLogRow(logData.Columns, record, &logData.Options)
if err != nil { log.Fatal(err) }
fmt.Println(line)`,
      output: 'ABC',
    },
    differs: 'Use `AppendLog` for small or untrusted files. For a trusted session, call `ReadLog` once and retain its columns and options. Append each `FormatLogRow` line plus a newline in O(1) time relative to prior rows.',
  },
  types: {
    name: 'Types',
    signature: types.join('\n'),
    params: [],
    returns: 'Types for ordered JSON, encoder options, write profiles, logs and errors.',
    errors: [],
    example: { code: 'var profile terset.EncodeProfile = terset.ProfileCompact\nfmt.Println(profile == terset.ProfileCompact)', output: 'true' },
    differs: '`Object` keeps the order of its `Member` values. Use `ErrorKind` and `LogErrorCode` to distinguish failures.',
  },
} as const satisfies Record<string, LanguageApiSlice>;
