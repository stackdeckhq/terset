# Terset conformance

This is the language-neutral suite for the [Terset format](../packages/terset/SPEC.md).
This folder holds the Format 1.0 suite. The versioned folders hold the
suites for [Format 1.1](#format-11), [Format 1.2](#format-12),
[Format 1.3](#format-13), [Format 1.4](#format-14), [Format 1.5](#format-15),
[Format 1.6](#format-16) and [Format 1.7](#format-17).
The [write profile](#write-profile) has its own suite. JavaScript and
Python are two separate implementations, each with its own encoder and
decoder. Both run every format and write profile encode, decode and
rejection case here in CI, from 1.0 through 1.6. Format 1.7 is opt-in,
and each implementation runs its suite once it supports 1.7. The tests use
only their language's standard library.

The [Log](#log) suite in `log/` is frozen ahead of the package runtimes.
No package exports a Log API yet. In CI, the JavaScript package test runs
every Log case and rejection through a reference oracle that is written
from SPEC.md alone and lives with the package tests. The JavaScript,
Python and Rust runtimes will run the same files once they ship the Log
API.

## Files and JSON shapes

All files are UTF-8 JSON. Their exact shapes are:

| File | Shape | Meaning |
| --- | --- | --- |
| `manifest.json` | `{ "formatVersion": "1.0" }` | The format version of this suite. A test matches it to SPEC.md. |
| `cases.json` | Array of `{ "name": string, "input": object or array, "encoded": string }` or `{ "name": string, "recipe": recipe }` | Every entry tests exact encoding, decoding and round trips. The three recipes expand into the same input and expected-text pair. |
| `rejections.json` | Array of strings | Every string must be refused by a decoder, including noncanonical spellings. |
| `rejection-errors.json` | Array of `{ "name": string, "text": string, "error": string }` | Every `text` must be refused. `error` is the current exact exception message shared by the two packages. |

The format freezes acceptance, rejection and decoded values. The two package
test runners additionally check `rejection-errors.json` messages word for
word. JavaScript checks `SyntaxError`; Python checks `ValueError`. Those
language-specific checks preserve existing regressions. The format defines
no portable error codes or kinds, and error wording is outside the freeze.
An independent implementation can use its own exceptions and messages.

`packages/terset/tests/rules-cases.json` is separate. Its shape is an array of
`{ "name": string, "text": string, "rules": string, "features": string[] }`.
It checks prompt guidance, not the frozen data format. `RULES`, `rulesFor`
and `rules_for` remain tunable and versioned by date, currently 2026-11-29.

## Values, numbers and order

JSON can spell lone UTF-16 surrogate code units with escapes such as
`"\ud800"`. Preserve those units when loading inputs. Do not replace them
with U+FFFD. In expected Terset text, a literal JSON escape has its backslash
escaped by the fixture's outer JSON string. Thus `"x: \"\\ud800\""` describes
the Terset text `x: "\ud800"`. Valid surrogate pairs represent one astral
character. They appear literally in encoded text. Keep NFC and NFD distinct.

All input numbers describe IEEE-754 binary64 values. Parse decimal tokens
as binary64, including tokens that look like large integers. For example,
the fixture token `1000000000000000100` represents the same binary64 value
as the exactly representable integer `1000000000000000128`. The expected
text uses the first spelling. A JSON loader that preserves arbitrary-size
integers needs an explicit conversion. The Python runner also tests native
integers when converting them to binary64 loses no precision. Numbers have
no tagged or string-based replacement representation in the fixtures.

Keep object member order when loading fixtures and comparing decoded values.
Canonical array-index keys, from `0` through `4294967294`, come first in
numeric order. Other string keys keep insertion order. `01` and `4294967295`
are ordinary keys. Apply this rule recursively. An unordered object
comparison alone does not prove a round trip preserves order. Keys have no
separate order array in the fixtures.

## Recipes

Recipes keep stress cases small without calling an encoder to invent the
expected text. `compactJSON` below means the exact JSON spelling defined
in SPEC.md, not a platform's default JSON serializer. Every count and depth
in a recipe is a nonnegative integer.

- `{ "kind": "repeat-text", "text": string, "count": integer }`:
  repeat `text` exactly `count` times to get `s`. Set
  `items = [{ "id": "1", "name": s, "summary": s }]` and
  `input = { "items": items, "text": s }` in that order. Expected text is
  `"items: " + compactJSON(items) + LF + "text: " + s`.
- `{ "kind": "rows", "count": integer, "prefix": string, "suffix": string }`:
  for `i` from 0 through `count - 1`, create
  `{ "id": decimalString(i + 1), "name": prefix + decimalString(i) + suffix }`
  in that order. Set `input = { "items": rows }`. Expected text is
  `"items[" + decimalString(count) + "]:" + LF + "id" + TAB + "name" + LF`,
  followed by each raw `id + TAB + name` row joined with LF. Add no final LF.
- `{ "kind": "depth", "depth": integer, "leaf": string }`:
  start with `v = leaf` and wrap it as `{ "next": v }` exactly `depth` times.
  Set `input = { "nested": v }`. Expected text is `"nested: "`, followed by
  `'{"next":'` repeated `depth` times, `compactJSON(leaf)`, then `"}"`
  repeated `depth` times.

The committed recipes use 50,000 repetitions of `ñ` for 100 kB of UTF-8
text, 5,000 rows, and 499 wrappers around the leaf `底`. These exact shapes
make the formulas above canonical. They are fixture instructions, not a
general alternate encoding algorithm.

The reference expansion helpers are
`packages/terset/tests/shared-recipes.ts` and
`packages/terset-py/tests/test_terset.py`. The JavaScript fixture generator
is `packages/terset/tests/generate-cases.ts`. The committed JSON is the
expected result for independent implementations. Running that generator
is not a substitute for passing the frozen suite.

## Requirements and limits

A conforming encoder, writing Format 1.0, writes exactly the expected text
for every positive case. This includes key order, quotes, numeric spelling, table selection
and JSON fallback. A conforming decoder accepts every positive case and
returns its value with key order intact. It rejects every entry in both
rejection files. It accepts only canonical text, even when another spelling
would parse into the same value. Re-encoding each decoded value as Format 1.0
must produce the original text.

The suite samples the format. Passing it does not replace the specification.
Implement these limits too:

- The root is an object or array. Its depth is 0. Each object field or array
  element adds one, even when the child is a scalar. Depth 500 is valid;
  depth 501 is rejected. Table framing never resets depth.
- Header paths have at most 8 segments. Objects at the eighth segment stay
  in JSON cells. Longer paths are rejected.
- Table counts run from 2 through 9007199254740991 with no leading zero.
  Counts exclude the header. Every row has exactly the header width.
- Numeric negative zero, nonfinite numbers and cycles are rejected.
  Text `"-0"` remains a string. Strings retain their Unicode code units.
- The 100 kB and 5,000-row cases are valid inputs, not maximum sizes.
  Available memory and runtime stack limits can also constrain input size.

## Test your own implementation

Load the fixtures directly from this folder. Expand all three recipes and
keep the normal entries too. Do not generate expected text with the encoder
under test.

```text
assert loadJSON("manifest.json").formatVersion == "1.0"
for case in loadJSON("cases.json", numbers=binary64, keepObjectOrder=true):
    input, text = expandRecipeOrReadPair(case)
    assert utf8(encode(input, format="1.0")) == utf8(text)
    decoded = decode(text)
    assert sameValuesAndKeyOrder(decoded, input)
    assert utf8(encode(decoded, format="1.0")) == utf8(text)
for text in loadJSON("rejections.json"):
    assert decodeRefuses(text)
for case in loadJSON("rejection-errors.json"):
    assert decodeRefuses(case.text)
```

## Format 1.1

Format 1.1 adds named cells for sparse fields. `1.1/manifest.json` is
`{ "formatVersion": "1.1" }`. `1.1/cases.json` and `1.1/rejections.json`
have the same shapes as the 1.0 files above, with no recipes. A 1.1 encoder
writes each `encoded` text exactly, and a 1.1 decoder rejects each rejection.
A 1.1 decoder still accepts every 1.0 case. It rejects a document that mixes
1.0 empty cells with 1.1 named cells.

```text
assert loadJSON("1.1/manifest.json").formatVersion == "1.1"
for case in loadJSON("1.1/cases.json", numbers=binary64, keepObjectOrder=true):
    assert utf8(encode(case.input, format="1.1")) == utf8(case.encoded)
    decoded = decode(case.encoded)
    assert sameValuesAndKeyOrder(decoded, case.input)
for text in loadJSON("1.1/rejections.json"):
    assert decodeRefuses(text)
```

## Format 1.2

Format 1.2 adds slash-separated entry paths. It uses the path candidate only
if the entire document saves at least 256 UTF-8 bytes over format 1.1.
The cases cover both sides of the margin. A path has at most eight
segments. A slash inside a quoted key is literal.

The files in `1.2/` have the same shapes as those in `1.1/`. Run the
same checks with format `"1.2"`. A 1.2 decoder must also keep accepting
the canonical 1.0 and 1.1 texts with their original key order. It rejects
documents that match none of the three versions.

## Format 1.3

Format 1.3 picks the smallest table by UTF-8 bytes, trying every split
from the first sparse field through a fully positional table. A split with
both empty positional and named cells must save at least 256 bytes over the
1.2 split. Ties keep the earlier split. Nested positional columns can span
absent objects when at least two rows contain the object.

Run the same checks in `1.3/` with format `"1.3"`. If a case has an
`encoded12` string, also check it against the 1.2 encoder and decode it
to the same value. Keep running all earlier suites, including their
rejections, against the 1.3 decoder.

## Format 1.4

Format 1.4 writes sparse break rows as named cells in wide list tables.
The split still follows the 1.3 rules. The cases cover the row width and
sparsity checks, the guard for dropping unused columns, and column labels
that match exact field names and nested paths. They also cover numeric
columns, including floats, empty cells, mixed types and the unlabeled
first column. Keyed tables and tables without breaks keep their 1.3 form.

Run the same checks in `1.4/` with format `"1.4"`. Check 1.3 encoding
against `encoded13` when present and against `encoded` otherwise.
Decode both texts to the same value. Keep running all earlier suites,
including their rejections, against the 1.4 decoder.

## Format 1.5

Format 1.5 adds shared child headers and indented groups. The cases cover
fallback cells, tags, keyed parents, dotted columns, break rows, the depth
limit and the document byte margin. Run the same checks in `1.5/` with
format `"1.5"`. When a case has an `encoded14` string, check it against
the 1.4 encoder and decode both texts to the same value. Keep running all
earlier suites, including their rejections, against the 1.5 decoder.

## Format 1.6

Format 1.6 is the default. It adds column constants, sequences, string
templates, defaults, nullable nested columns and trailing empty cell
trimming. "Document choice (format 1.6)" in SPEC.md says when that text
replaces the 1.5 text. The first test is a column count times a row
count, not a byte difference.
Run the same checks in `1.6/` with format `"1.6"`. Keep running all
earlier suites, including their rejections, against the 1.6 decoder.

## Format 1.7

Format 1.7 is opt-in. It adds inline framing (`{key:word,...}` and
`[word,...]` with unquoted words), packed ISO-8601 columns (`col@mask`),
a document dictionary (`@dict [...]` with `^0` to `^z` markers and `^^`
for a literal caret), and defaults that need at least three rows and 60
percent of the table. The encoder keeps the cheapest candidate by the
token estimate in SPEC.md, so many small values keep their 1.6 or earlier
text. The files in `1.7/` have the same shapes as those in `1.6/`.

The cases cover inline objects, root arrays and special keys, strings that
must stay quoted, small values that keep strict JSON, ISO masks with
millisecond, offset, date-only and absent cells, the three-row minimum,
dictionaries with path roots, carets, object lines and twelve entries,
the 60 percent default threshold in root and child tables, defaults
next to ISO columns, and a default with no absent cell. They also pin
the 64-row and 63-row edge of the 1.6 document choice, inline values in
a table with only named cells, a table with mixed nested cells, and a
dictionary entry of exactly 256 UTF-16 code units of astral text next
to a 257-unit term that stays ordinary text. The rejections cover inline
syntax errors, the depth limit (including an inline leaf at depth 501),
noncanonical inline spellings, invalid dictionary lists and references
(including a 257-unit astral entry), invalid ISO headers and cells, and a
minority default in 1.7-only text, in a root table and in a child table
next to an ISO column.

An inline leaf at depth 500 is valid. The cases file cannot hold that
input, because inside the file it would sit at JSON depth 502. The
JavaScript package checks it in its own tests.

```text
assert loadJSON("1.7/manifest.json").formatVersion == "1.7"
for case in loadJSON("1.7/cases.json", numbers=binary64, keepObjectOrder=true):
    assert utf8(encode(case.input, format="1.7")) == utf8(case.encoded)
    decoded = decode(case.encoded)
    assert sameValuesAndKeyOrder(decoded, case.input)
    assert utf8(encode(decoded, format="1.7")) == utf8(case.encoded)
for text in loadJSON("1.7/rejections.json"):
    assert decodeRefuses(text)
```

Keep running all earlier suites, including their rejections, against the
1.7 decoder. The rules line is outside the freeze, so the cases carry no
rules. The JavaScript package checks the 1.7 rules sentences in its own
tests.

## Write profile

`write-profile/` sits beside the versioned suites because it tests the
row reader with external columns. `write-profile/manifest.json` identifies
it as `{ "profile": "write" }`.

- `cases.json` is an array of `{ "name": string, "columns": columns,
  "text": string, "records": object[] }`. Pass the answer `text` and
  `columns` to the row reader and compare the records in order, including
  each record's field order. The number and escape rules above apply.
- `rejections.json` has the same `name`, `columns` and `text` fields.
  The row reader must refuse each pair. If `"invalidColumns": true`
  appears, the prompt helper must also refuse the columns.
- `boolean-prompts.json` holds `full` and `compact` prompt templates for
  one boolean column `active` (`default: false`). Replacing `{boolean}`
  with `1/0` when `shortBooleans` is true or `true or false` when false
  must match `writePrompt` byte for byte for all four `(compact,
  shortBooleans)` combinations.

In a valid case, `columns` is an array of `{ "path": string, "type":
"string" | "number" | "boolean" }`. The answer starts with the first
data row, an opening code fence or `END_ROWS`. The application supplies the
header through the columns. The canonical encoder and decoder tests still
run against their format-specific fixtures.

## Log

`log/` tests Log version 1 from the "Log" section of SPEC.md: one header
line, then canonical rows, with LF after every line. `log/manifest.json`
is `{ "profile": "log", "logVersion": "1" }`. The Log suite has its own
error codes, so every rejection names one.

Every `cases.json` entry has `name`, `kind`, `columns`, `options` and
`log`. `columns` is an array of `{ "path", "type" }` objects that may also
have `default`, `prefix`, `suffix` and `"nullable": true`. `options` is
`{ "trimTrailingTabs": boolean, "shortBooleans": boolean }`. Each kind
adds fields:

| Kind | Extra fields | Check |
| --- | --- | --- |
| `read` | `records` | Read `log` and compare the records in order, including field order. |
| `append` | `records` or `answer`, and `expected` | Append the records, or the model answer read with the log columns, options and `END_ROWS`. The result equals `expected`, which starts with `log` byte for byte. |
| `slice` | `slice` and `expected` | Slice `log` with `{ "kind": "head" or "tail", "count" }` or `{ "kind": "range", "start", "end" }`. The result equals `expected`. |

For every case, creating a log from `columns` and `options` gives the
first line of `log` and its LF. Reading `log` must succeed.

Every `rejections.json` entry has `name`, `kind` and `error`:

| Kind | Extra fields | Check |
| --- | --- | --- |
| `read` | `log` | Reading fails. |
| `append` | `log` and `records` or `answer` | Appending fails and returns no text. |
| `slice` | `log` and `slice` | Slicing fails. |
| `create` | `columns` and `options` | Creating the log fails. |

`error` is one of `empty`, `line-ending`, `unterminated`, `header`,
`schema`, `width`, `cell`, `canonical`, `record`, `answer` or `argument`.
The codes are part of the Log freeze. Every implementation must reject
every entry and must expose the code of the failure to its conformance
adapter, as a field on its error, an error subclass or a mapping the
adapter owns. The adapter compares that code with `error` exactly. The
public API may raise its language's usual exception, and message wording
is outside the freeze. When an entry has several faults, SPEC.md "Log
errors" fixes which one wins. In pseudocode:

```text
for case in cases:
  assert create(case.columns, case.options) == first line of case.log + LF
  records = read(case.log)
  if case.kind == "read": assert records == case.records
  if case.kind == "append": assert append(case.log, case.records if "records" in case else case.answer) == case.expected
  if case.kind == "slice": assert slice(case.log, case.slice) == case.expected
for rejection in rejections:
  assert the entry point for rejection.kind fails with rejection.error
```

## Run the package tests

From the repository root, run the existing implementations with:

```sh
pnpm --dir packages/terset test
```

```sh
pnpm test:py
```

These are source-checkout tests. npm tarballs and Python wheels do not ship
or require this folder. Keep each format version's fixtures separate and
retain the older suites.

## License

MIT. See [LICENSE](../LICENSE).
