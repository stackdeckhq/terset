<p align="center">
  <img src="https://terset.dev/brand/terset-mark.svg" alt="Terset" width="64" height="64">
</p>

<h1 align="center">Terset</h1>

<p align="center">A compact text format for JSON records in LLM prompts. Same data, fewer input tokens.</p>

<p align="center">
  <img src="https://img.shields.io/npm/v/@stackdeck/terset" alt="npm version">
  <img src="https://img.shields.io/pypi/v/terset" alt="PyPI version">
  <img src="https://img.shields.io/crates/v/terset" alt="crates.io version">
  <a href="https://pkg.go.dev/github.com/stackdeckhq/terset-go"><img src="https://pkg.go.dev/badge/github.com/stackdeckhq/terset-go.svg" alt="Go Reference"></a>
  <img src="https://img.shields.io/npm/l/@stackdeck/terset" alt="license MIT">
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen" alt="zero dependencies">
</p>

<p align="center"><a href="https://terset.dev">terset.dev</a> · <a href="https://terset.dev/docs">Docs</a> · <a href="https://terset.dev/try">Try it with your JSON</a></p>

<!-- docs:pitch -->
Terset is a compact text format for sending lists of JSON records to a language model. JSON repeats every key in every record, and the model reads each repeat as input tokens. Terset writes the list as one table instead. The keys go in a header once, and each record becomes a row. `decode` turns the text back into the same JSON.

- **Fewer tokens.** Over the 11 benchmark cases, Terset 1.7 used 52.8% fewer tokens than compact JSON and 39.8% fewer than the best form of TOON, another table format for prompts. These counts use the open `o200k_base` tokenizer. [See the benchmark](#benchmark).
- **Lossless.** `decode` gives back the same JSON, key order included. The benchmark decodes every Terset output and checks it against its input before counting it.
- **Uneven records keep their table.** A record can skip fields and still sit in the table. A list of records inside a row can become a small table of its own.
- **Same text from JavaScript, Python, Rust and Go.** All four packages pass the same format tests.
- **Zero dependencies.** None of the packages installs anything else by default.
<!-- /docs:pitch -->

<!-- docs:quick -->
**Quick start**

JavaScript:

```sh
npm install @stackdeck/terset
```

```js
import { encode, decode, rulesFor } from "@stackdeck/terset";
const text = encode(data); // the data, in the user message
const rules = rulesFor(text); // right before the data
```

Python:

```sh
pip install terset
```

```python
from terset import encode, decode, rules_for
text = encode(data)  # the data, in the user message
rules = rules_for(text)  # right before the data
```

Rust:

```sh
cargo add terset
```

```rust
use terset::{decode, encode, rules_for};
let text = encode(&data)?; // the data, in the user message
let rules = rules_for(&text)?; // right before the data
```

Go:

```sh
go get github.com/stackdeckhq/terset-go
```

```go
import terset "github.com/stackdeckhq/terset-go"
text, err := terset.Encode(data) // the data, in the user message
rules, err := terset.RulesFor(text) // right before the data
```

`data` is any JSON object or array. Send the rules right before the data. When the model must write records, see [Let a model write records](#let-a-model-write-records). Full example: [JavaScript](#use-it), [Python](#python), [Rust](#rust), and [Go](#go).

For agents: [llms.txt](https://terset.dev/llms.txt), [agents.md](https://terset.dev/agents.md), [llms-full.txt](https://terset.dev/llms-full.txt). [All agent files](#for-agents).
<!-- /docs:quick -->

This repository holds the JavaScript, Python and Rust packages and the site. The [Go module](https://github.com/stackdeckhq/terset-go) has its own repository.

<!-- docs:contents -->
**Contents**

- [See it](#see-it)
- [Install](#install)
- [Use it](#use-it)
- [Python](#python)
- [Rust](#rust)
- [Go](#go)
- [How it compares](#how-it-compares)
- [How it works](#how-it-works)
- [Benchmark](#benchmark)
- [When not to use it](#when-not-to-use-it)
- [FAQ](#faq)
- [Reference](#reference)
- [For agents](#for-agents)
- [What is here](#what-is-here)
- [Develop](#develop)
- [License](#license)
<!-- /docs:contents -->

## See it

<!-- docs:see-it -->
[Try it with your JSON](https://terset.dev/try)

The same data, as compact JSON and as Terset.

```json
{"team":"core","users":[{"id":"u1","name":"Ada","role":"admin","active":true,"logins":41},{"id":"u2","name":"Ben","role":"ops","active":true,"logins":7},{"id":"u3","name":"Chen","role":"ops","active":false,"logins":0},{"id":"u4","name":"Dara","active":true,"logins":12,"note":"on leave"}]}
```

```text
team: core
users[4]:
id	name	role	active	logins	note
u1	Ada	admin	true	41	
u2	Ben	ops	true	7	
u3	Chen	ops	false	0	
u4	Dara		true	12	on leave
```

The gaps between cells are real tab characters.

The rules line for this text. It holds only the rules this text needs:

```text
Tables use tab-separated headers and rows. Empty cells mean absent. A leading bare id header marks string IDs.
```

Send the rules line once per prompt, right before the data. The data goes in the user message, before the question. The [benchmark page](https://terset.dev/benchmark#what-gets-sent) shows the full prompt.

Counts use the `o200k_base` tokenizer. The rules line and the data are counted together with a newline between them.

| Format | Bytes | Tokens |
| --- | --- | --- |
| Terset data alone | 140 | 56 |
| Terset data plus rules | 251 | 78 |
| Compact JSON | 289 | 99 |

With the rules included, four records use 21 fewer tokens in Terset.

Repeat the same record shapes to make 10 users, each with a unique ID. With the rules included, Terset uses 74 fewer tokens.

| Format | Bytes | Tokens |
| --- | --- | --- |
| Terset data alone | 207 | 92 |
| Terset data plus rules | 480 | 159 |
| Compact JSON | 683 | 233 |
<!-- /docs:see-it -->

`decode` turns the Terset text back into the same object, key order included.

## Install

<!-- docs:install -->
```sh
pnpm add @stackdeck/terset
```

```sh
npm install @stackdeck/terset
```

```sh
yarn add @stackdeck/terset
```

```sh
bun add @stackdeck/terset
```

Zero dependencies. Node 20 and up. Types are included.
<!-- /docs:install -->

## Use it

<!-- docs:use -->
Use `rulesFor(text)` for one result. For a cached system prompt, call `staticRules` once with the same options as `encode`. The `RULES` constant covers only legacy tables.

Save this as `example.mjs`.

```js
import { rulesFor, decode, encode } from "@stackdeck/terset";

/** @type {import("@stackdeck/terset").JsonRoot} */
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
  { role: "user", content: `Which users have no role?\n\n${rulesFor(text)}\n${text}` },
];

console.log(text);
console.log(JSON.stringify(decode(text)) === JSON.stringify(data)); // true
```

```sh
node example.mjs
```

Output (the gaps are tabs):

```text
team: core
users[3]:
id	name	role
u1	Ada	admin
u2	Ben	ops
u3	Chen	
true
```

1. `encode(value)` turns a JSON object or array into Terset text.
2. Send `rulesFor(text)` right before the data. For a cached system prompt, call `staticRules` once with the same encoder options.
3. `decode(text)` gives back the same value. For records a model writes, use `writePrompt` and `readRows`.

Never write Terset by hand. Use the package encoder (`Encode` in Go, `encode` elsewhere).

**JavaScript details**

- `"compact"` is the default. Try `encode(value, { profile: "readable" })` when your model struggles with compressed tables. It keeps repeated values explicit and can use more tokens. Compare both on your own questions. Use `format` alone to pin a wire version.
- On Node.js 20 or later, pipe JSON through `cat records.json | npx @stackdeck/terset > records.terset`. Decode it with `npx @stackdeck/terset -d records.terset`. Keep final tabs and newlines intact because they can mark absent cells.
- For a prompt, run `npx @stackdeck/terset --rules records.json`. This adds reading rules when needed. Leave off `--rules` for files you plan to decode.
- Terset ships as an ES module. In a CommonJS project, use `await import("@stackdeck/terset")` inside an async function.
- `decode` and `rulesFor` throw `SyntaxError` on any text they reject, and `TypeError` when the input is not a string.
- Values must be plain objects, arrays and JSON scalars. Class instances, symbol keys and sparse arrays throw `TypeError`.
- Numbers are JavaScript numbers. Numeric `-0`, `NaN` and infinities throw `TypeError`.

### Let a model write records

Terset is for a model to read. When a model must write records, use the write profile. `writePrompt(columns)` gives the instructions and a header for the columns you choose. Send it as the system message. The model answers with one tab-separated row per record and an `END_ROWS` line. `readRows(answer, columns)` checks the answer and gives back typed records.

```js
import { readRows, writePrompt } from "@stackdeck/terset";

/** @type {import("@stackdeck/terset").WriteColumn[]} */
const columns = [
  { path: "id", type: "string" },
  { path: "qty", type: "number" },
  { path: "address.city", type: "string" },
];

// Send this as the system message. The source text goes in the user message.
const prompt = writePrompt(columns);

// A model answer: one row per record, then END_ROWS. The second record has no city.
const answer = "a1\t2\tLisbon\nb2\t5\t\nEND_ROWS";

console.log(JSON.stringify(readRows(answer, columns)));
```

Output:

```text
[{"id":"a1","qty":2,"address":{"city":"Lisbon"}},{"id":"b2","qty":5}]
```

- **What it covers.** Flat records and one level of nested objects, such as `address.city`. Each column holds text, a number, or true or false. A record can leave any field out.
- **What it does not cover.** Lists inside records, keyed maps, deeper nesting and columns that change type. Ask the model for JSON for those. Do not ask a model to write full Terset tables. In one earlier run on 2026-11-30, the standard decoder read only 41 to 45 of 60 model-written tables exactly. The decoder is strict on purpose. It accepts one exact text for each value, so broken structure, such as a wrong row or cell count, fails to decode. A changed cell that is still valid decodes without an error. The write profile is the part built for model output.
- **Errors.** `readRows` throws `SyntaxError` on any answer that breaks the rules, such as a missing `END_ROWS` line or a cell that does not fit its type.
- **Measured.** On 2026-12-01, Claude Opus 5.5 and GPT 6.2 Sol each wrote 60 sets of invented records as JSON, TOON and the write profile. Every format got all 60 exactly right on both models. The write profile used 47.2% fewer output tokens than JSON and 37.7% fewer than TOON on Claude Opus 5.5, and 46.5% and 37.5% fewer on GPT 6.2 Sol. This is one run on synthetic records, with six record shapes and 5 to 100 records per set.

Cache `staticRules()` once for default data or `staticRules({ profile: "readable" })` for readable data. Match the encoder options.

`appendLog` validates the full log every call, useful for small or untrusted files. For a trusted growing session, call `readLog` once on load. Retain the columns and options. Each append takes O(1) time relative to prior rows. Add the newline yourself.

```js
const { columns, options } = readLog(text);
for (const row of turns) await file.appendFile(formatLogRow(columns, row, options) + "\n");
```

`readRowsStream` yields provisional rows. EOF confirms the end marker and any closing code fence. Stage and validate fields locally. Discard the batch on `SyntaxError` or failed validation.

```js
const staged = [];
for await (const row of readRowsStream(chunks, columns)) staged.push(validate(row));
commit(staged);
```
<!-- /docs:use -->

## Python

The same API for Python, with `rules_for` in snake case. Both packages write the same text.
See the [Python package README](./packages/terset-py/README.md).

<!-- docs:install-py -->
```sh
pip install terset
```

Zero dependencies. Python 3.10 and up. Type hints are included.
<!-- /docs:install-py -->

<!-- docs:use-py -->
Use `rules_for(text)` for one result. For a cached system prompt, call `static_rules` once with the same options as `encode`. The `RULES` constant covers only legacy tables.

Save this as `example.py`.

```python
from terset import JsonRoot, decode, encode, rules_for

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
    {"role": "user", "content": f"Which users have no role?\n\n{rules_for(text)}\n{text}"},
]

print(text)
print(decode(text) == data)  # True
```

```sh
python3 example.py
```

Output (the gaps are tabs):

```text
team: core
users[3]:
id	name	role
u1	Ada	admin
u2	Ben	ops
u3	Chen	
True
```

1. `encode(value)` turns a JSON object or array into Terset text.
2. Send `rules_for(text)` right before the data. For a cached system prompt, call `static_rules` once with the same encoder options.
3. `decode(text)` gives back the same value. For records a model writes, use `write_prompt` and `read_rows`.

Never write Terset by hand. Use the package encoder (`Encode` in Go, `encode` elsewhere).

**Python details**

- `"compact"` is the default. Try `encode(value, profile="readable")` when your model struggles with compressed tables. It keeps repeated values explicit and can use more tokens. Compare both on your own questions. Use `format` alone to pin a wire version.
- `decode` and `rules_for` raise `ValueError` on any text they reject, and `TypeError` when the input is not a string.
- Numbers follow JavaScript, so `1.0` writes as `1`. Decoded whole numbers within `[-2**53, 2**53]` become `int`. Others become `float`.
- An `int` that a binary64 float cannot hold exactly, such as `9007199254740993`, raises `TypeError` instead of rounding.
- Numeric `-0`, `nan`, infinities, cycles and types other than `dict`, `list`, `str`, numbers, `bool` and `None` raise `TypeError`.
- Dictionary order is kept, with array-index keys such as `"2"` and `"10"` first, in numeric order, as in JavaScript.
- `encode` takes the read-only `JsonInputRoot` type, so type checkers accept narrower `dict` and `list` types. At run time, every container must be a built-in `dict` or `list`. A tuple, another mapping or a subclass raises `TypeError`. `decode` returns `JsonRoot`. The package ships `py.typed`.

#### Write records in Python

Same write profile as [Let a model write records](#let-a-model-write-records) above, with `write_prompt` and `read_rows`.

```python
from terset import WriteColumn, read_rows, write_prompt

columns: list[WriteColumn] = [
    {"path": "id", "type": "string"},
    {"path": "qty", "type": "number"},
    {"path": "address.city", "type": "string"},
]

# Send this as the system message. The source text goes in the user message.
prompt = write_prompt(columns)

# A model answer: one row per record, then END_ROWS. The second record has no city.
answer = "a1\t2\tLisbon\nb2\t5\t\nEND_ROWS"

print(read_rows(answer, columns))
```

Output:

```text
[{'id': 'a1', 'qty': 2, 'address': {'city': 'Lisbon'}}, {'id': 'b2', 'qty': 5}]
```

- **Errors.** `read_rows` raises `ValueError` on any answer that breaks the rules, such as a missing `END_ROWS` line or a cell that does not fit its type.

Cache `static_rules()` once for default data or `static_rules(profile="readable")` for readable data. Match the encoder options.

`append_log` validates the full log every call, useful for small or untrusted files. For a trusted growing session, call `read_log` once on load. Retain the columns and options. Each append takes O(1) time relative to prior rows. Add the newline yourself.

```python
log = read_log(text)
for row in turns:
    file.write(format_log_row(log.columns, row, log.options) + "\n")
```

`iter_rows` yields provisional rows. EOF confirms the end marker and any closing code fence. Stage and validate fields locally. Discard the batch on `ValueError` or failed validation.

```python
staged = [validate(row) for row in iter_rows(chunks, columns)]
commit(staged)
```
<!-- /docs:use-py -->

## Rust

<!-- docs:rust -->
The official Rust crate is [`terset`](https://crates.io/crates/terset) (Rust 1.85+, zero runtime dependencies by default, optional `serde` feature):

```sh
cargo add terset
```

See [`packages/terset-rs/README.md`](./packages/terset-rs/README.md) and [docs.rs/terset](https://docs.rs/terset) for usage, `serde` integration, streaming `iter_rows`, and benchmarks.

**Format versions.** The encoder writes format version 1.7 by default. Text written in format 1.0 still decodes, as does every later format. For readers on 0.9.x decoders, pin format 1.6 (`encode(value, { format: "1.6" })` in JavaScript, `encode(value, format="1.6")` in Python, `FormatVersion::V1_6` in Rust, or `EncodeWith(value, EncodeOptions{Format: Format16})` in Go). For older readers, pin the newest format your oldest decoder supports.
<!-- /docs:rust -->

## Go

<!-- docs:go -->
The official Go module is [`github.com/stackdeckhq/terset-go`](https://github.com/stackdeckhq/terset-go). Go 1.22 and up. Zero runtime dependencies. Run the command inside a Go module.
```sh
go get github.com/stackdeckhq/terset-go
```

Save this as `main.go`.
```go
package main

import (
    "fmt"
    "log"

    terset "github.com/stackdeckhq/terset-go"
)

func main() {
    raw := []byte(`{"team":"core","users":[{"id":"u1","name":"Ada","role":"admin"},{"id":"u2","name":"Ben","role":"ops"},{"id":"u3","name":"Chen"}]}`)
    data, err := terset.ParseJSON(raw)
    if err != nil { log.Fatal(err) }
    text, err := terset.Encode(data)
    if err != nil { log.Fatal(err) }
    rules, err := terset.RulesFor(text)
    if err != nil { log.Fatal(err) }

    // Send the question, fitted rules and data together in the user message.
    prompt := "Which users have no role?\n\n" + rules + "\n" + text
    _ = prompt

    decoded, err := terset.Decode(text)
    if err != nil { log.Fatal(err) }
    fmt.Println(text)
    fmt.Println(decoded.Equal(data))
}
```
```sh
go run main.go
```

For a trusted session, call `ReadLog` once. Append each `FormatLogRow` result with a newline. Each append takes O(1) time relative to earlier rows. Treat `RowScanner` rows as provisional until the final error check passes.

See [pkg.go.dev](https://pkg.go.dev/github.com/stackdeckhq/terset-go) for the Go API and [the Go MCP recipe](https://terset.dev/recipes#mcp-sdk-go) for a tool server.
<!-- /docs:go -->

## How it compares

<!-- docs:compare -->
- **Compact JSON** is the baseline here. Terset is smaller in 10 of 11 cases on o200k_base.
- **TOON** is another table format for prompts. Terset is smaller in 11 of 11 cases on o200k_base. TOON's best form is smaller in 0 on o200k_base, all listed in the benchmark below. When records skip a field or hold a list, TOON drops its table and writes one line per field. Terset keeps the table.
- **CSV** needs no rules line. Where it reads back to the same data, it is smaller than Terset in 0 of 11 cases on o200k_base. It has no types and cannot tell null, a missing field and empty text apart, so its text does not always read back to the same JSON. Nested values fit only as JSON inside a cell.
- **YAML and pretty JSON** are easy for people to read and cost the most in total here. Over all 11 cases on o200k_base, Terset is 60.8% smaller than YAML and 68.1% smaller than pretty JSON.
<!-- /docs:compare -->

## How it works

<!-- docs:how-it-works -->
- **Lists become counted tables.** A list of two or more objects becomes a tab-separated header and one row per record. A named list starts with `name[N]:`. A root table starts with `[N]` on its own line.
- **Table size.** Compare a list table's header and rows with compact JSON in UTF-8 bytes, then add the count. A tie keeps JSON.
- **Maps can become keyed tables.** An object entry can use `name{N}:`. The first column, `@key`, holds each row's key. The complete named block must be shorter than the entry with compact JSON.
- **Missing fields are absent.** An empty cell means absent. A table can also write sparse fields as `name=value` after the columns. Empty text is `""`. Null is `null`.
- **Quotes keep types.** Text that looks like a number, boolean or null is JSON-quoted, so `"42"` stays text and `42` stays a number.
- **The `id` column.** A bare `id` header first in a list table marks string ids, so `007` stays `007`. An unflattened first `id` column in a list table that does not meet the string-id rules is written `"id"` and keeps typed cells. Uniform objects can expand into dotted columns. Keyed tables use ordinary typed cells for `id`.
- **Dotted columns.** Objects with the same ordered keys can become columns such as `address.city`. At least two rows must contain the object. Rows without it leave those cells empty. A literal dotted field name is quoted.
- **Path entries.** A slash separates nested keys, as in `a/b: 1`. The encoder uses paths when the whole document saves at least 256 UTF-8 bytes over writing it without paths.
- **Child tables.** Lists of records inside table rows can share a header. A column such as `items[]` marks a child table. The encoder uses child tables when they save at least 256 UTF-8 bytes.
- **Format 1.7 encoding.** The default encoder also chooses inline framing, compact ISO-8601 timestamp packing, majority defaults, and document-level `@dict` references whenever they lower the estimated token count with rules included.
- **Counts are checked.** The decoder rejects missing or extra rows. It reads the canonical text for formats 1.0 through 1.7.
- **Where tables go.** Tables can appear at the root, under a field or under a path such as `a/b[3]:`. The encoder keeps key and column order.

Full rules: [SPEC.md](./packages/terset/SPEC.md).
<!-- /docs:how-it-works -->

## Benchmark

<!-- docs:bench-summary -->
Total tokens over all 11 cases. Lower is better. Terset counts include its rules line. TOON best is the smaller of TOON's comma and tab forms.

| Format | o200k_base |
|---|---|
| Terset | 27,742 |
| TOON best | 46,068 |
| Compact JSON | 58,808 |
| YAML | 70,846 |
| Pretty JSON | 87,020 |

- o200k_base: TOON's best is smaller than Terset on none of the 11 cases. The 2 file-list cases hold 52% of Terset's total. Per case, the median saving is 41.6% against compact JSON and 36.4% against TOON's best.

Counts use Terset 1.7. Open the section below for every case, the input cost and the method.
<!-- /docs:bench-summary -->

<!-- docs:bench-details -->
<details>
<summary>Every case, the input cost and the method</summary>

### o200k_base

| Case | Terset | Compact JSON | YAML | TOON best | Terset vs compact JSON |
|---|---|---|---|---|---|
| UI text, uneven rows | 493 | 697 | 812 | 814 | -29.3% |
| UI text, uniform rows | 451 | 737 | 910 | 518 | -38.8% |
| Translation batch | 845 | 1,448 | 1,674 | 1,110 | -41.6% |
| File list, short | 5,052 | 12,808 | 15,304 | 10,315 | -60.6% |
| File list, long | 9,484 | 19,969 | 23,966 | 15,502 | -52.5% |
| 200 users | 3,594 | 9,051 | 10,924 | 5,589 | -60.3% |
| Metrics, numbers and booleans | 1,647 | 4,798 | 5,999 | 3,181 | -65.7% |
| Deep nested config | 250 | 251 | 316 | 296 | -0.4% |
| Mixed-type array | 63 | 63 | 89 | 99 | 0.0% |
| Reviews, long text | 3,460 | 4,308 | 5,006 | 3,662 | -19.7% |
| Orders with line items | 2,403 | 4,678 | 5,846 | 4,982 | -48.6% |
| Total | 27,742 | 58,808 | 70,846 | 46,068 | -52.8% |

Terset, rules line included, is under TOON's best in 11 of 11 cases and under compact JSON in 10 of 11.

Over all 11 cases, Terset totals 27,742 tokens: 52.8% fewer than compact JSON (58,808), 68.1% fewer than pretty JSON (87,020), 60.8% fewer than YAML (70,846), and 39.8% fewer than TOON's best (46,068).

### Input cost at list price

Input cost for 1,000 requests of each case, in US dollars. Input tokens only, at the list price on the day it was read. It is not a bill.

GPT 6.2 Sol at $2 per million input tokens, context up to 272K, on the `o200k_base` counts:

| Case | Terset | Compact JSON | Terset vs compact JSON |
|---|---|---|---|
| UI text, uneven rows | $0.99 | $1.39 | $0.40 less |
| UI text, uniform rows | $0.90 | $1.47 | $0.57 less |
| Translation batch | $1.69 | $2.90 | $1.21 less |
| File list, short | $10.10 | $25.62 | $15.52 less |
| File list, long | $18.97 | $39.94 | $20.97 less |
| 200 users | $7.19 | $18.10 | $10.91 less |
| Metrics, numbers and booleans | $3.29 | $9.60 | $6.31 less |
| Deep nested config | $0.50 | $0.50 | the same |
| Mixed-type array | $0.13 | $0.13 | the same |
| Reviews, long text | $6.92 | $8.62 | $1.70 less |
| Orders with line items | $4.81 | $9.36 | $4.55 less |
| Total | $55.48 | $117.62 | $62.14 less |

How it was measured:

- The `o200k_base` counts use Terset 1.7 and run locally.
- All 11 case inputs are made-up data in this repository: `apps/site/src/data/count-cases.json`, built by `pnpm cases` from seed 20261117. `pnpm numbers` recounts them with o200k_base.
- The seed sweep is `pnpm sweep`. It draws each case shape from seeds 20261117 to 20262116 with the same generator, counts each draw with o200k_base as above, and writes `apps/site/src/data/seed-sweep.json`. A range is the 5th to the 95th percentile by nearest rank. A tie is not smaller.
- Every format gets the same input, root arrays included.
- Compact JSON is `JSON.stringify(value)`, with no spaces and no line breaks. It is the main baseline for sample-case headline percentages unless another format is named.
- Pretty JSON is `JSON.stringify(value, null, 2)`, with a 2-space indent.
- YAML is the `yaml` package, version 2.9.1, `stringify` with default options.
- TOON is the `@toon-format/toon` package, version 4.4.0, the smaller of its comma and tab forms for each case.
- CSV is plain comma CSV for data that is one list of records, and n/a otherwise. Each CSV is read back and checked; lossy means it did not come back as the same typed data.
- Terset o200k_base counts include rulesFor(text), fitted to each encoded text, once per prompt. The full RULES reference is 139 tokens.
- Each Terset output is decoded and compared with its input, after UTF-8 transport, before it is counted.

How the cost was worked out:

- Cost is the input tokens of one request times the list price, shown per 1,000 requests of that case. It is input only: no output tokens, no caching and no discounts. It is not a bill.
- GPT 6.2 Sol is $2 per million input tokens, context up to 272K ([pricing](https://developers.openai.com/api/docs/pricing)). It is applied to the `o200k_base` counts. Those are tokenizer counts, not counts reported for that model, so the GPT 6.2 Sol figure assumes that tokenizer.
- The pricing page was read on 2026-12-04.

Where Terset does not win:

- Compact JSON ties Terset on mixed-type array (63 vs 63).

Across 1,000 seeds of the same 11 case shapes, counted with o200k_base, Terset wins, ties or loses against compact JSON and TOON the same way on every seed.

Token counts say nothing about answer quality. Terset is about fewer tokens. Other tokenizers and models will give other counts. See the [full benchmark](https://terset.dev/benchmark) for pretty JSON and CSV counts.

</details>

### Answer accuracy

On 244 questions and seven models, Terset 1.7 used 46.2% fewer input tokens than compact JSON.

With Terset instead of compact JSON, Sol got 1 more answer right, Helium got 2 more and Haiku got 4 more. Opus got 1 fewer answer right, Sonnet got 4 fewer, Terra got 10 fewer and Luna got 14 fewer.

Data sets where Terset scored lower than compact JSON: Sol (-1 on event logs); Helium (-1 on GitHub repos); Opus (-2 on event logs, -2 on keyed objects, -1 on analytics); Sonnet (-4 on nested orders, -3 on event logs, -1 on nested config, -1 on the missing fields structure check); Haiku (-5 on nested groups, -3 on event logs, -1 on nested orders); Terra (-7 on GitHub repos, -5 on event logs, -1 on flat tables); Luna (-9 on event logs, -7 on nested orders, -3 on flat tables, -1 on analytics, -1 on the control structure check).

#### GPT 6.2 Sol

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 240 of 244 | 98.4% | 95.9% to 99.4% | 623,850 | $1.37 | - |
| Compact JSON | 239 of 244 | 98.0% | 95.3% to 99.1% | 1,160,425 | $2.44 | 43.9% |
| Pretty JSON | 238 of 244 | 97.5% | 94.7% to 98.9% | 1,698,348 | $3.53 | 61.2% |
| TOON | 240 of 244 | 98.4% | 95.9% to 99.4% | 1,022,824 | $2.16 | 36.6% |

#### Gemini Helium

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 242 of 244 | 99.2% | 97.1% to 99.8% | 623,850 | n/a | n/a |
| Compact JSON | 240 of 244 | 98.4% | 95.9% to 99.4% | 1,160,425 | n/a | n/a |
| Pretty JSON | 240 of 244 | 98.4% | 95.9% to 99.4% | 1,698,348 | n/a | n/a |
| TOON | 243 of 244 | 99.6% | 97.7% to 99.9% | 1,022,824 | n/a | n/a |

#### Claude Opus 5.5

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 236 of 244 | 96.7% | 93.7% to 98.3% | 623,850 | n/a | n/a |
| Compact JSON | 237 of 244 | 97.1% | 94.2% to 98.6% | 1,160,425 | n/a | n/a |
| Pretty JSON | 240 of 244 | 98.4% | 95.9% to 99.4% | 1,698,348 | n/a | n/a |
| TOON | 242 of 244 | 99.2% | 97.1% to 99.8% | 1,022,824 | n/a | n/a |

#### Claude Sonnet 5.5

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 233 of 244 | 95.5% | 92.1% to 97.5% | 623,850 | n/a | n/a |
| Compact JSON | 237 of 244 | 97.1% | 94.2% to 98.6% | 1,160,425 | n/a | n/a |
| Pretty JSON | 235 of 244 | 96.3% | 93.1% to 98.0% | 1,698,348 | n/a | n/a |
| TOON | 238 of 244 | 97.5% | 94.7% to 98.9% | 1,022,824 | n/a | n/a |

#### Claude Haiku 5.5

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 221 of 244 | 90.6% | 86.3% to 93.6% | 623,850 | n/a | n/a |
| Compact JSON | 217 of 244 | 88.9% | 84.4% to 92.3% | 1,160,425 | n/a | n/a |
| Pretty JSON | 208 of 244 | 85.2% | 80.3% to 89.1% | 1,698,348 | n/a | n/a |
| TOON | 199 of 244 | 81.6% | 76.2% to 85.9% | 1,022,824 | n/a | n/a |

#### GPT 6.1 Terra

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 225 of 244 | 92.2% | 88.2% to 95.0% | 623,850 | n/a | n/a |
| Compact JSON | 235 of 244 | 96.3% | 93.1% to 98.0% | 1,160,425 | n/a | n/a |
| Pretty JSON | 231 of 244 | 94.7% | 91.1% to 96.9% | 1,698,348 | n/a | n/a |
| TOON | 230 of 244 | 94.3% | 90.6% to 96.6% | 1,022,824 | n/a | n/a |

#### GPT 6 Luna

| Format | Correct | Accuracy | 95% interval | Input tokens | Cost | Terset costs less by |
| --- | --- | --- | --- | --- | --- | --- |
| Terset | 148 of 244 | 60.7% | 54.4% to 66.6% | 623,850 | n/a | n/a |
| Compact JSON | 162 of 244 | 66.4% | 60.3% to 72.0% | 1,160,425 | n/a | n/a |
| Pretty JSON | 164 of 244 | 67.2% | 61.1% to 72.8% | 1,698,348 | n/a | n/a |
| TOON | 163 of 244 | 66.8% | 60.7% to 72.4% | 1,022,824 | n/a | n/a |

#### Paired with compact JSON

| Model | Only Terset / Only JSON | Exact p |
| --- | ---: | ---: |
| Sol | 4 / 3 | 1 |
| Helium | 3 / 1 | 0.625 |
| Opus | 5 / 6 | 1 |
| Sonnet | 6 / 10 | 0.4545 |
| Haiku | 24 / 20 | 0.6516 |
| Terra | 7 / 17 | 0.0639 |
| Luna | 15 / 29 | 0.0488 |

Each pair is one question answered in both formats. Only Terset / Only JSON counts the questions where exactly one of the two was right. Questions both got right or both got wrong do not change the test. Exact two-sided McNemar p, unadjusted.

Pretty JSON is indented with 2 spaces. Compact JSON has no spaces or line breaks.

The comparison shows one complete four-format run per model. Scores can vary between runs. Run dates: 2026-12-09 and 2026-12-20. Reasoning effort: Sol low, Helium low, Opus medium, Sonnet medium, Haiku medium, Terra low and Luna low. Seven paired tests. None stays below 0.05 after Holm adjustment.

Some models included working before their answer. The benchmark page also shows how scores change when the same final-line check is applied to every format.

The 95% accuracy ranges of all four formats overlap on six of seven models (Sol, Helium, Opus, Sonnet, Terra and Luna) and do not all overlap on one (Haiku). That does not prove the formats are equally accurate.
Against compact JSON, Terset cost 43.9% less on GPT 6.2 Sol.

Cost is at public API list price: input and output tokens times list prices read on 2026-12-09. Input tokens are exact o200k_base counts of the submitted prompt, without the CLI harness context. Answers ran through subscription CLIs with zero tool invocations, scored by fixed rules with no model judge. These runs used Terset 1.7 with a rules line for each text.

Method and limits: [terset.dev/benchmark](https://terset.dev/benchmark#accuracy). Every answer and its score: [2026-12-09](https://github.com/stackdeckhq/terset/tree/main/bench/published/2026-12-09) and [2026-12-20](https://github.com/stackdeckhq/terset/tree/main/bench/published/2026-12-20).

Every number here uses Terset 1.7. Older runs in earlier formats stay in [bench/published/](https://github.com/stackdeckhq/terset/tree/main/bench/published).
<!-- /docs:bench-details -->

## When not to use it

<!-- docs:when-not -->
- **No lists of records.** Small config files can stay close to compact JSON. The config example uses no rules and ties compact JSON on o200k_base.
- **One-row lists.** A list needs two or more objects to become a table on its own.
- **Mixed arrays.** A list with any item that is not an object stays JSON.
- **Lists inside rows.** Lists of records inside table rows can share a child header. The encoder uses child tables when they save at least 256 UTF-8 bytes. Otherwise the lists stay JSON inside their cells.
- **Hard limits.** The root must be an object or an array. Numeric `-0` and nesting deeper than 500 levels are explicit errors.
- **Channels that rewrite whitespace.** Cells are separated by tabs. If a channel turns tabs into spaces or trims tabs at the end of a line, the text can fail to decode. Pass the text through unchanged.
- **Model answers in other shapes.** The write profile covers flat records and one level of nested objects. For lists inside records, keyed maps, deeper nesting and columns that change type, ask the model for JSON. Do not ask a model to write full Terset tables.
<!-- /docs:when-not -->

## FAQ

<!-- docs:faq -->
**Is it stable?** It is a young format, first published in November 2026. Text written in format 1.0 still decodes, and so does text in every later format up to 1.7. Each newer format needs a decoder at least as new. When some readers run an older package, pin `format` when you encode. The encoder writes format 1.7 by default. The rules text sent to the model may still change. The packages are at 0.x, so their API can still change.

**Does it change answer accuracy?** With Terset instead of compact JSON, Sol got 1 more answer right, Helium got 2 more and Haiku got 4 more. Opus got 1 fewer answer right, Sonnet got 4 fewer, Terra got 10 fewer and Luna got 14 fewer. The 95% accuracy ranges of all four formats overlap on six of seven models (Sol, Helium, Opus, Sonnet, Terra and Luna) and do not all overlap on one (Haiku). That does not prove the formats are equally accurate. See [answer accuracy](https://terset.dev/benchmark#accuracy).

**What does it add over TSV?**  Terset keeps types, so `42`, `"42"`, `true` and `null` stay apart. It tells an absent field, null and empty text apart. It holds nested objects and lists. Each table states its row count and the syntax is strict, so a table missing rows or a broken row fails to decode. These checks cover structure only. An edited cell that is still valid, a truncated final value that stays valid text, or fields cut from the end of the root object decode without an error. When integrity matters, check the length or add a checksum in transport. `decode` gives back the same JSON. A spec and shared format tests keep the JavaScript, Python, Rust and Go packages in step. If your rows are flat, uniform and plain text, TSV is a fine choice.

**Why not use structured outputs?** Structured outputs make a model return valid JSON that fits your schema. They are a fine choice for model answers. Terset is mainly for the data you send in, where it cuts input tokens. For answers, the write profile is an option when output tokens matter and the records fit its scope: flat records and one level of nested objects. We have not compared it with structured outputs. In one run on invented records, the write profile used fewer output tokens than JSON on both models. See [Writing records](https://terset.dev/benchmark#writing).

**Do I have to explain the format to the model?** Yes, once per prompt. Send `rulesFor(text)` (`rules_for` in Python and Rust, `RulesFor` in Go) right before the data. It holds only the rules that text needs, and it is empty when the text needs none. For a cached system prompt, use `staticRules()`, `static_rules` or `StaticRules` with matching encoder options.

**Where does the name come from?** TERse SETs: a set of records, written tersely.
<!-- /docs:faq -->

## Reference

<!-- docs:reference -->
Every function, parameter, error and limit for JavaScript, Python, Rust and Go is at [terset.dev/docs](https://terset.dev/docs) (Rust crate docs also on [docs.rs/terset](https://docs.rs/terset), Go docs on [pkg.go.dev](https://pkg.go.dev/github.com/stackdeckhq/terset-go)).

The encoder writes format version 1.7 by default. Text written in format 1.0 still decodes, as does every later format. For readers on 0.9.x decoders, pin format 1.6 (`encode(value, { format: "1.6" })` in JavaScript, `encode(value, format="1.6")` in Python, `FormatVersion::V1_6` in Rust, or `EncodeWith(value, EncodeOptions{Format: Format16})` in Go). For older readers, pin the newest format your oldest decoder supports.

In a child table, `field[]` marks a list column. Its shared header and child rows are indented one space deeper than the parent. A list can have up to three levels of child tables.

Wide list tables can write short break rows entirely as `name=value`. A column used only by breaks drops out if every break still has fewer cells than the header. In a table with breaks, filled cells after the first column carry their column label if a break shares that column or every filled positional cell in it holds a number.

For append-only logs and lazy row streams without re-encoding old rows, use `createLog`, `appendLog`, `sliceLog`, `readLog`, `logRulesFor`, `formatLogRow`, and `encodeRowsStream` (snake_case in Python and Rust, PascalCase in Go).
<!-- /docs:reference -->

<!-- docs:implementations -->
| Language | Package | Install | Conformance |
| --- | --- | --- | --- |
| JavaScript | [@stackdeck/terset](https://www.npmjs.com/package/@stackdeck/terset) | `pnpm add @stackdeck/terset` | Passes the 1.7 suite |
| Python | [terset](https://pypi.org/project/terset/) | `pip install terset` | Passes the 1.7 suite |
| Rust | [terset](https://crates.io/crates/terset) | `cargo add terset` | Passes the 1.7 suite |
| Go | [github.com/stackdeckhq/terset-go](https://pkg.go.dev/github.com/stackdeckhq/terset-go) | `go get github.com/stackdeckhq/terset-go` | Passes the 1.7 suite |

All four packages also run the shared suites for earlier formats. See [versions and conformance suites](https://terset.dev/format#versions).
<!-- /docs:implementations -->

Experimental: [terset-blood](https://github.com/stackdeckhq/terset-blood) is a standalone Blood implementation passing the shared conformance suite.

## For agents

<!-- docs:agents -->
Plain text files an agent can fetch without running a page. Every page on terset.dev links all of them in its footer, and llms.txt and llms-full.txt in its head.

- [terset.dev/llms.txt](https://terset.dev/llms.txt): Start here. What Terset is, install, a short example, the rules and a link to every other file.
- [terset.dev/llms-full.txt](https://terset.dev/llms-full.txt): The agent guide, the reference, the spec and the benchmark in one file.
- [terset.dev/agents.md](https://terset.dev/agents.md): The agent guide. Install, the encode call, the rules, how to read a table and when to keep JSON.
- [terset.dev/skill/SKILL.md](https://terset.dev/skill/SKILL.md): A skill file any agent harness can load. It teaches reading Terset, encoding it with the package, and reading model-written records with the write profile.
- [terset.dev/docs.md](https://terset.dev/docs.md): The reference for JavaScript, Python, Rust and Go. Install, the API, errors and limits.
- [terset.dev/spec.md](https://terset.dev/spec.md): Every rule of the format, with examples.
- [terset.dev/benchmark.md](https://terset.dev/benchmark.md): The method, the limits and every token count.

To teach a coding agent Terset, paste the prompt at [terset.dev/agents](https://terset.dev/agents) into its instructions.
<!-- /docs:agents -->

## What is here

- [`packages/terset`](./packages/terset): the JavaScript and TypeScript package. Zero dependencies.
- [`packages/terset-py`](./packages/terset-py): the Python package. Zero dependencies.
- [`packages/terset-rs`](./packages/terset-rs): the Rust crate (`crates.io/crates/terset`). Zero dependencies by default.
- [Go module](https://github.com/stackdeckhq/terset-go) and [Go API reference](https://pkg.go.dev/github.com/stackdeckhq/terset-go).
- [`apps/site`](./apps/site): the site at terset.dev, with the docs, the benchmark and the agent files.

Built by Luis Serrano at StackDeck.

## Develop

Node 24 and pnpm 10.

```sh
pnpm install
pnpm gate
```

`pnpm gate` runs the type check, lint, tests, the build and a deploy dry run.
The package alone runs with `node --test tests/*.test.ts` from
`packages/terset`.

## License

MIT, copyright (c) 2026 TrueWear, LLC. See [LICENSE](./LICENSE).

### Trademarks

The MIT license covers the code in this repository, not trademarks. "Terset", "StackDeck" and their logos and brand marks remain the property of TrueWear, LLC. Forks and derivative works may not use these names or marks in a way that implies endorsement or official affiliation.
