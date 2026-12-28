import type { JsPyApiEntry } from './docs-api.ts';
import type { PerLang } from './docs.ts';
import { GO_PUBLIC_EXPORTS } from './docs-go.ts';
import { RUST_PUBLIC_EXPORTS } from './docs-rust.ts';
import { PACKAGE_NAME } from './site.ts';
import { FORMAT_VERSIONS } from './versions.ts';

const FORMAT_LITERALS = FORMAT_VERSIONS.map((version) => JSON.stringify(version));

export const TYPES_API: JsPyApiEntry = {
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
      code: `import { encode } from "${PACKAGE_NAME}";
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
};

/** Every name each package exports. */
export const PUBLIC_EXPORTS: PerLang<readonly string[]> = {
  js: [
    'encode', 'decode', 'rulesFor', 'staticRules', 'RULES', 'JsonValue', 'JsonObject', 'JsonRoot',
    'encodeWithRules', 'EncodedWithRules',
    'FormatVersion', 'EncodeProfile', 'EncodeOptions', 'writePrompt', 'readRows', 'readRowsStream',
    'WriteColumn', 'WriteOptions',
    'LogError', 'appendLog', 'createLog', 'encodeRowsAsyncStream', 'encodeRowsStream',
    'formatLogRow', 'logRulesFor', 'readLog', 'sliceLog',
    'Log', 'LogColumn', 'LogErrorCode', 'LogOptions', 'LogSlice',
  ],
  py: [
    'encode', 'decode', 'rules_for', 'static_rules', 'RULES', 'JsonValue', 'JsonObject', 'JsonRoot',
    'encode_with_rules', 'EncodedWithRules',
    'JsonInputValue', 'JsonInputRoot', 'FormatVersion', 'EncodeProfile', 'write_prompt', 'read_rows',
    'iter_rows', 'WriteColumn',
    'Log', 'LogError', 'LogOptions', 'append_log', 'create_log', 'encode_rows_stream',
    'format_log_row', 'log_rules_for', 'read_log', 'slice_log',
  ],
  rs: RUST_PUBLIC_EXPORTS,
  go: GO_PUBLIC_EXPORTS,
};
