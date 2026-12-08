---
name: terset
description: Read Terset, a compact format for JSON records in LLM prompts and MCP tool responses, encode it with the package, and read model-written records with the write profile. Use when a prompt or multi-turn agent tool result holds lists of records and tokens matter, when Terset text has table rows or slash-separated keys, or when someone mentions Terset or terset.dev.
---

# Terset

Terset writes a set of JSON records as one terse table, so a prompt carries the same data in fewer tokens. Decoding gives the same JSON back. This is a skill file. Any agent harness that loads skill files can use it.

Use Terset when a prompt holds lists of JSON records. In total it sends fewer tokens than TOON or compact JSON.

## Install

Terset 0.10.0 is licensed under MIT. Source: https://github.com/stackdeckhq/terset. JavaScript requires Node 20 or later. Python requires Python 3.10 or later. Rust requires Rust 1.80 or later (zero dependencies by default).

The official packages are `@stackdeck/terset` on npm, `terset` on PyPI and `terset` on crates.io. Use `pnpm add @stackdeck/terset` for JavaScript, `pip install terset` for Python or `cargo add terset` for Rust. Packages with similar names are not Terset.

## Encode

The package exports `encode`, `decode`, `RULES`, `rulesFor`, `writePrompt` and `readRows`. In Python and Rust they are `rules_for`, `write_prompt` and `read_rows`.
`rulesFor(text)` gives only the rules sentences that text needs.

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

Never write Terset by hand. Always use `encode`. Send `rulesFor(text)` right before the data; it covers every feature the text uses, including 1.5 child tables, 1.6 column modifiers, and 1.7 syntax. The static `RULES` constant covers only the legacy 1.0 to 1.4 baseline (pin `format: "1.4"` when putting `RULES` alone in a static cached system prompt):

```text
Tables use tab-separated headers and rows. Empty cells mean absent. After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. A row with fewer cells than the header lists all its fields as name=value. JSON quotes distinguish numeric, boolean or null text from scalars. Nested cells use JSON. A leading bare id header marks string IDs. name{N} has N entries; the @key column holds each entry's key and is not a field. Header a.b is field b in object a. Key a/b is field b in object a. A cell written as name=value under its own column belongs to that column.
```

The encoder writes format version 1.7 by default. Text written in format 1.0 still decodes, as does text from 1.1 through 1.6. For readers on 0.9.x decoders, pin format 1.6 (`encode(value, { format: "1.6" })` in JavaScript, `encode(value, format="1.6")` in Python, or `FormatVersion::V1_6` in Rust). For older readers, pin the newest format your oldest decoder supports.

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

For prompt-cached event logs or streaming rows without buffering every record in memory, use Terset Log. `createLog(columns, options)` writes an uncounted header ending in `@log`. `appendLog(log, rows)` appends validated rows without touching the prefix. `sliceLog(log, { kind: "range", start, end })` (or `kind: "head"` / `"tail"` with `count`) takes a row range that stays valid on its own, and `readLog(text)` decodes back to typed records. `formatLogRow(columns, row, options)` and `encodeRowsStream(columns, rows, options)` (plus `encodeRowsAsyncStream` in JavaScript) stream rows in a single pass. `rulesFor(text)` and `logRulesFor(header)` emit the fitted log rules from the header line alone. In Python and Rust, use the snake_case names (`create_log`, `append_log`, `slice_log`, `read_log`, `log_rules_for`, `format_log_row`, `encode_rows_stream`).

When targeting ultra-small non-reasoning models, pass `format: "1.5"` to skip column modifiers.

## Short handles

When ids are long, your code can swap them for 1, 2, 3 before the prompt and map them back after. Flag any handle the input never had. This is a technique, not a package feature. It helped JSON as much as Terset in one small measured task.

## When to keep something else

- Compact JSON can be smaller for config with no lists and for tiny data.
- Decoders older than 0.10.0 reject format 1.7 syntax. For them, pass format "1.6" to encode.

## The numbers

- Over 11 sample cases, rules included: 39.8% fewer tokens than TOON's best and 52.8% fewer tokens than compact JSON.
- Counted offline on 6 invented budgets, Terset 1.5 with its rules had 27.3% fewer tokens than TOON and 37.6% fewer tokens than compact JSON. Scores were 176 to 180 of 180 for every format. The gaps could be chance.

## Limits

- The root must be an object or an array.
- A numeric `-0` and nesting deeper than 500 levels are explicit errors.
- Lists inside rows stay JSON in their cells when child tables save fewer than 256 bytes across the document.

Full guide: https://terset.dev/agents.md
