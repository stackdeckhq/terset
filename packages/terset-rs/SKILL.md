---
name: terset
description: Read Terset, a compact format for JSON records in LLM prompts and MCP tool responses, encode it with the package, and read model-written records with the write profile. Use when a prompt or multi-turn agent tool result holds lists of records and tokens matter, when Terset text has table rows or slash-separated keys, or when someone mentions Terset or terset.dev.
---

# Terset

Terset writes a set of JSON records as one terse table, so a prompt carries the same data in fewer tokens. Decoding gives the same JSON back. This is a skill file. Any agent harness that loads skill files can use it.

Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON.

## Install

Terset 0.11.1 is available on npm, PyPI and crates.io and as a Go module under the MIT license. Source: https://github.com/stackdeckhq/terset. JavaScript requires Node 20 or later. Python requires Python 3.10 or later. Rust requires Rust 1.85 or later (zero dependencies by default). The Go module requires Go 1.22+ and has zero runtime dependencies.

Official packages: `@stackdeck/terset` on npm, `terset` on PyPI, `terset` on crates.io and `github.com/stackdeckhq/terset-go` for Go. Packages with similar names are not Terset.

Install with `pnpm add @stackdeck/terset`, `pip install terset`, `cargo add terset`, or `go get github.com/stackdeckhq/terset-go`.

## Encode

The package exports `encode`, `decode`, `RULES`, `rulesFor`, `staticRules`, `writePrompt` and `readRows`. In Python and Rust they are `rules_for`, `static_rules`, `write_prompt` and `read_rows`.
`rulesFor(text)` gives only the rules sentences that text needs.
`encodeWithRules(data)` (`encode_with_rules` in Python and Rust, `EncodeWithRules` in Go) returns the same text and rules in one pass when you need both.
`"compact"` is the default encoding profile. Try `profile: "readable"` (Python `profile="readable"`, Rust `EncodeOptions::with_profile(EncodeProfile::Readable)`) when a model struggles with compressed tables; it keeps repeated values explicit and can use more tokens. Use `format` alone to pin an exact wire version.

```js
import { encode, decode, rulesFor } from "@stackdeck/terset";
const text = encode(data); // the data, in the user message
const rules = rulesFor(text); // right before the data
```

```python
from terset import encode, decode, rules_for
text = encode(data)  # the data, in the user message
rules = rules_for(text)  # right before the data
```

```rust
use terset::{decode, encode, rules_for};
let text = encode(&data)?; // the data, in the user message
let rules = rules_for(&text)?; // right before the data
```

```go
import terset "github.com/stackdeckhq/terset-go"
text, err := terset.Encode(data) // the data, in the user message
rules, err := terset.RulesFor(text) // right before the data
```

Check each Go error before continuing. Go also exports `Decode`, `StaticRules`, `WritePrompt`, `ReadRows` and `NewRowScanner`. The [Go MCP server recipe](https://terset.dev/recipes#mcp-sdk-go) needs Go 1.25+ for the SDK.

Always use `encode` or `Encode`. Send `rulesFor(text)` before each result or cache `staticRules()` once (`static_rules` in Python and Rust, `StaticRules` in Go). Match the encoder options. `RULES` is legacy only:

```text
Tables use tab-separated headers and rows. Empty cells mean absent. After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. A row with fewer cells than the header lists all its fields as name=value. JSON quotes distinguish numeric, boolean or null text from scalars. Nested cells use JSON. A leading bare id header marks string IDs. name{N} has N entries; the @key column holds each entry's key and is not a field. Header a.b is field b in object a. Key a/b is field b in object a. A cell written as name=value under its own column belongs to that column.
```

The encoder writes format version 1.7 by default. Text written in format 1.0 still decodes, as does every later format. For readers on 0.9.x decoders, pin format 1.6 (`encode(value, { format: "1.6" })` in JavaScript, `encode(value, format="1.6")` in Python, `FormatVersion::V1_6` in Rust, or `EncodeWith(value, EncodeOptions{Format: Format16})` in Go). For older readers, pin the newest format your oldest decoder supports.

## How to read it

A list starts with `key[N]:` and a keyed table with `key{N}:`. `N` counts rows. Keyed tables start with `@key`, and each row starts with its key. Fields that only some rows have can follow the columns as `name=value`. Empty cells mean absent. Bare `id` means string IDs. Quoted `"id"` keeps typed cells. Uniform nested fields in rows can use dotted columns. Read `a/b: 1` as `{"a":{"b":1}}`. The encoder uses paths when the whole document saves at least 256 UTF-8 bytes over writing it without paths.

`field[]` marks a list column with a shared child header. Its header and rows sit one space deeper than the parent table. With several child columns, a tab and space mark the child field before its rows.

```terset
team: core
users: [{id:u1,name:Ada,role:null},{id:u2,role:ops},{id:u3,name:"42",tags:[new]}]
```

The same data as JSON:

```json
{"team":"core","users":[{"id":"u1","name":"Ada","role":null},{"id":"u2","role":"ops"},{"id":"u3","name":"42","tags":["new"]}]}
```

A larger root array starts with `[N]`, where a quoted `"id"` header keeps numeric ids typed; a tiny three-row root list can stay inline or JSON when that beats the table rules, while quotes keep `"007"` and `"true"` as text:

```terset
[{id:7,code:"007",ok:true},{id:8,code:B12,ok:false},{id:9,code:"true"}]
```

The same data as JSON:

```json
[{"id":7,"code":"007","ok":true},{"id":8,"code":"B12","ok":false},{"id":9,"code":"true"}]
```

## Answers

When a model must write records, use the write profile. Pass the columns your code expects, each a path and a type (`string`, `number` or `boolean`). Send `writePrompt(columns)` as the system message. The model writes one tab-separated row per record, then `END_ROWS`. `readRows(answer, columns)` checks the answer and gives back typed records. It throws on any answer that breaks the rules. Python raises `ValueError`.

The profile covers flat records and one level of nested objects, such as `address.city`. For lists inside records, keyed maps, deeper nesting and columns that change type, ask the model for JSON. Do not ask a model to write full Terset tables.

## Append-only logs and streaming

For event logs that grow over a session, use Terset Log. Appending never rewrites earlier rows, so a cached prompt prefix stays valid.

- `createLog(columns, options)` writes an uncounted header ending in `@log`.
- `appendLog(log, rows)` checks and appends rows.
- `sliceLog(log, { kind: "range", start, end })`, or `kind: "head"` or `"tail"` with `count`, takes rows that stay valid on their own.
- `readLog(text)` decodes back to typed records.
- `formatLogRow` and `encodeRowsStream` (plus `encodeRowsAsyncStream` in JavaScript) stream rows in one pass.
- `logRulesFor(header)` gives the log rules from the header line alone.

Python and Rust use snake_case: `create_log`, `append_log`, `slice_log`, `read_log`, `log_rules_for`, `format_log_row`, `encode_rows_stream`. Go uses `CreateLog`, `AppendLog`, `SliceLog`, `ReadLog`, `LogRulesFor`, `FormatLogRow` and `EncodeRowsStream`.

For readable tables, cache `staticRules({ profile: "readable" })`. For logs use `logRulesFor` instead.

`appendLog` revalidates the full log on every call. Use it for small or untrusted files. In a trusted growing session validate once on load. Retain the columns and options. Each append takes O(1) time relative to earlier rows. `formatLogRow` omits the newline.

```js
const { columns, options } = readLog(text);
for (const row of turns) await file.appendFile(formatLogRow(columns, row, options) + "\n");
```

Treat `readRowsStream` and `iter_rows` output as provisional. Stage rows, validate fields and commit only after EOF confirms the end marker and any closing code fence. Discard the batch on error.

## Short handles

When ids are long, your code can swap them for 1, 2, 3 before the prompt and map them back after. Flag any handle the input never had. This is a technique, not a package feature.

## When to keep something else

- Compact JSON can tie Terset on tiny data, such as a short mixed-type array.
- Decoders older than 0.10.0 reject format 1.7 syntax. Pin format "1.6" for 0.9.x readers, or the newest format your oldest decoder supports.

## The numbers

- Over 11 sample cases, rules included: 39.8% fewer tokens than TOON's best and 52.8% fewer tokens than compact JSON.
- Across 1,000 new seeds for each of the 11 cases, Terset 1.7 used fewer tokens than TOON's best in 11,000 of 11,000 runs.

## Limits

- The root must be an object or an array.
- A numeric `-0` and nesting deeper than 500 levels are explicit errors.
- Lists inside rows stay JSON in their cells when child tables save fewer than 256 bytes across the document.

Full guide: https://terset.dev/agents.md
