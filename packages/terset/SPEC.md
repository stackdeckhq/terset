# Terset format

Format version 1.6

TERse SETs. Terset writes a JSON object or array as short lines. Any list of
two or more objects becomes one tab-separated table when that is smaller
than compact JSON. The encoder measures that choice before writing break
rows, removing unused columns or adding labels. The final table can be
larger than compact JSON.

## Stability

Format 1.0 freezes every text a 1.0 encoder may write, the value each text
represents, and what a 1.0 decoder must accept and must reject. The encoder
rules below choose exactly one text for each value, including its key
order. A decoder must accept only that canonical text. A different spelling
of the same value must be rejected.

A change that makes any 1.0 text decode differently, or makes a decoder
reject valid 1.0 text, requires Format 2.0. An additive change that older
decoders reject cleanly uses a new minor format version. Each version keeps
its own fixtures. The language-neutral 1.0 suite lives in `conformance/`
at the repository root. Format versions are separate from package versions.

Format 1.1 adds named cells for sparse table fields (see "Named cells").
A 1.0 decoder rejects 1.1 named tables, because `name=value` is not a valid
header column. A 1.1 encoder writes 1.1 text by default and writes 1.0 text
on request. A 1.1 decoder accepts the canonical 1.1 text of a value and the
canonical 1.0 text of the same value. It rejects a document that mixes the
two. The 1.1 suite lives in `conformance/1.1/`.

Format 1.2 adds path entries for fields
inside objects when the document meets the byte margin in "Path entries".
A bare slash between keys is new syntax that 1.0 and 1.1 decoders reject.
A 1.2 decoder accepts the canonical text of any of the three versions.
The 1.2 suite lives in `conformance/1.2/`.

Format 1.3 adds sparse positional columns and allows nested columns
across absent objects. A 1.3 decoder accepts the canonical text of all
four versions. Its suite lives in `conformance/1.3/`.

Format 1.4 adds named break rows to wide list tables and labels shared
and numeric columns in those tables.
A 1.4 decoder accepts the canonical text of all five versions. Its suite
lives in `conformance/1.4/`. The rules below apply to all versions unless
they name a version.

Format 1.5 is the default in both packages. It adds shared child tables
for lists inside table rows. A 1.4 decoder rejects text with child tables.
Text without child tables is byte-identical to 1.4. The 1.5 suite lives in
`conformance/1.5/`.

Format 1.6 is opt-in via `format: "1.6"` (JavaScript) or `format="1.6"`
(Python). It adds column constants (`col==val`), arithmetic and ISO-8601
timestamp sequences (`col+=start[,step]`), string templates (`col~pre*suf`
and `col~pre*suf=def`), dominant-value defaults (`col=val`), nullable
nested object flattening (`a?.b`), and trailing empty cell trimming when
the complete 1.6 document saves at least 32 UTF-8 bytes over 1.5. Both
packages read canonical text from all seven versions. The 1.6 suite lives
in `conformance/1.6/`.

The rules line, `RULES`, `rulesFor` and `rules_for` output, and prompt text
for models are outside this freeze. They remain tunable and are versioned
by date. The current guidance below is dated 2026-12-03. Performance and
package APIs are also outside the freeze. In the current packages, use
`encode(value, { format: "1.5" })` in JavaScript or
`encode(value, format="1.5")` in Python to pin 1.5 text. Use `"1.4"`,
`"1.3"`, `"1.2"`, `"1.1"` or `"1.0"` to write an earlier version.

Error message wording is outside the freeze. The current package tests pin
JavaScript `SyntaxError` and Python `ValueError` for rejected text. The
`rejection-errors.json` fixture also pins each listed message for those two
packages as a regression check. It defines no portable error code or kind.
Other implementations must refuse those texts, but may use their own error
types and messages.

## Data

The encoder accepts a root JSON object or array. Its values are plain
objects, dense arrays, strings, booleans, null and finite numbers.
Undefined, cycles, symbol keys, non-plain objects and depth above 500 are
errors. Numeric `-0` is an explicit error. Text `"-0"` round-trips. An empty
root object is `{}`. Key order is JavaScript own enumerable key order,
including the integer-key ordering JSON uses.

An array-index key is a canonical decimal integer from 0 through
4294967294, with no leading zero except `0` itself. These keys come first
in ascending numeric order. All other keys keep insertion order at every
object level. Thus `4294967295`, `01` and `-0` are ordinary string keys.
Key order is part of the value for canonical encoding and round trips.

Numbers have IEEE-754 binary64 semantics. A language with arbitrary-size
integers must supply the same binary64 value, rather than preserve extra
integer precision. An encoder must reject values outside this data model.

## Canonical encoder

The following rules are requirements, including quoting, table selection
and fallback. An encoder must write their exact result.

### Lines and cells

Each root field is `key: value`, `key[N]:` followed by a list table, or
`key{N}:` followed by a keyed table. A root array starts with `[N]` on its
own line when it is a table. Otherwise it is compact JSON. N counts data
rows, excluding the header. Compact JSON lists carry no count. Lines use
LF. There is no added final LF. An absent final one-column cell is an empty
row, so that text ends with LF. Simple keys match
`[A-Za-z_$][A-Za-z0-9_$.-]*`. Other keys are JSON strings.

A table has one tab-separated header, with any first field. In a table
without named cells, each row has exactly that many tab-separated cells,
including trailing empty cells. An empty cell means the field is absent. Empty text is `""`. Null is `null`.
Numbers, booleans and null keep their types in every ordinary column.

A leading bare `id` header marks string ids. Its cells are bare strings,
even `1`, `true` or `007`. This needs every row to start with a nonempty
string id with no edge whitespace and no troublesome characters. An
unflattened first `id` column in a list table that does not meet these rules
is written `"id"`, which selects ordinary typed cells. A uniform object in
`id` can expand into dotted columns. Keyed tables and `id` columns that are
not first use ordinary typed cells.

Other strings are written bare unless they are empty, have edge
whitespace, start with a double quote, bracket or brace, contain control
characters, DEL, U+0085, U+2028 or U+2029, or look numeric. Numeric-looking
includes `007`, `+5`, `1e3`, `.5` and `-0`. The words true, false, null,
undefined, NaN, Infinity and -Infinity are quoted as text. Other scalars and
nested values are compact JSON. Tabs and LF inside text use JSON escapes.
Lone surrogate code units are JSON-escaped, so UTF-8 transport cannot
replace them. Astral pairs are kept as they are.

Here troublesome characters mean U+0000 through U+001F, U+007F, U+0085,
U+2028, U+2029 and lone surrogate code units. Edge whitespace is exactly
U+0009 through U+000D, U+0020, U+00A0, U+1680, U+2000 through U+200A,
U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF.

Numeric-looking text matches this whole ASCII pattern:

```text
[-+]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][-+]?[0-9]+)?
```

Compact JSON uses the key order above and ECMAScript `JSON.stringify`
spelling, with no optional whitespace. Strings escape double quotes and
backslashes. Backspace, tab, LF, form feed and CR use `\b`, `\t`, `\n`,
`\f` and `\r`. Other U+0000 through U+001F characters and lone surrogates
use lowercase `\uXXXX` escapes. Other characters stay literal, including
astral pairs, U+0085, U+2028 and U+2029 inside JSON strings. There is no
Unicode normalization or slash escaping.

Number spelling is the shortest decimal that round-trips to the same
binary64 value, using ECMAScript's nearest-decimal and even-tie rules.
Nonzero magnitudes from 1e-6 inclusive to 1e21 exclusive use fixed notation.
Other nonzero magnitudes use lowercase `e`, an explicit `+` for a positive
exponent, and no exponent leading zeros. Zero is `0`. For example, 1e-6 is
`0.000001`, 1e-7 is `1e-7`, and 1e21 is `1e+21`.

### Table selection and fallback

An array of two or more objects becomes a table when the header and data
rows are strictly shorter than the array's compact JSON in UTF-8 bytes.
This comparison excludes the count line or named table line. The count is
added after selection.

The header holds each field once, in an order that every row's own key
order follows. Number the fields in the order they are first seen, reading
the rows in order and each row's keys in order. A field may be placed once
every field before it in any row is placed. Of the fields that may be
placed, place the lowest-numbered one next. So when first-seen order
already fits every row, the header is first-seen order. For example, rows
`{a, c}` then `{b, c}` give the header `a b c`, and rows `{a, b}` then
`{c, a}` give `c a b`. Fields may be absent, the first field included.
Empty object rows are allowed when the list has at least one field. No id
is required. Numeric ids, booleans, null and mixed-type columns are
supported.

There is one fallback. The whole list stays compact JSON if it has fewer
than two rows, a row that is not an object, no fields, key orders that no
one header can follow (such as `{a, b}` then `{b, a}`), or a table that is
not smaller. Inside a root object this is a `key: JSON` line. At the root
it is the JSON array itself.

Tables are chosen only at the root or as entries. In 1.0 and 1.1, entries
are direct fields of a root object. Starting in 1.2 they can also be path entries.
Lists inside table cells stay compact JSON through 1.4. Terset does no sorting, no
column reordering beyond the header rule above, and no constant hoisting.

An entry whose value is a map of at least two objects may use
a keyed table. Its name is `key{N}:`. Its first header cell is the bare
marker `@key`. That column holds each entry's key as bare text. It is not
a field in the entry object. All other cells use ordinary typed rules,
including an `id` field. The row header follows the same header rule as
list tables. Missing fields and empty entry objects are allowed.
Root maps do not become keyed tables.

Entry keys must be nonempty, have no edge whitespace or troublesome
characters, and must not look like a root field line. Otherwise the whole
map stays compact JSON. A keyed table is selected only when its complete
named block is strictly shorter in UTF-8 bytes than `key: JSON`. A tie
keeps compact JSON.

In formats 1.0 through 1.2, a column becomes nested columns when every row
contains an object there with the same nonempty key list in the same
order. All path segments must be simple keys without a dot. Expand those
keys in place and apply the same rule recursively, up to 8 path segments.
An object at the eighth segment stays a JSON cell. For example,
`address.city` is field `city` inside object `address`. If a nested object
is absent, empty, differently ordered or has an ineligible key, keep that
column as JSON. A literal field name containing a dot is JSON-quoted in
the header. A literal `@key` field is also JSON-quoted.

One-column strings that look like a root `key:` line are JSON-quoted. If an
id looks like such a line, the header uses the typed `"id"` mode instead.
This includes counted root lines such as `key[2]:` and `key{2}:`.
A lookalike starts with a simple key or a quoted key-shaped prefix,
optionally followed by a bracketed or braced run of ASCII digits, then a
colon and any remaining text. This check includes quoted prefixes with
invalid JSON escapes and counts that would be invalid in a real field.
This extra quoting applies only to one-column list tables. Keyed entry
keys must avoid these lookalikes regardless of table width. String ids
in wider list tables may contain them as raw text.
Root field lines hold no raw tabs. Read exactly N rows after the header.
Every row must have the exact header width, apart from named cells.

### Named cells (format 1.1)

A 1.1 table splits its header at the first header field that some row
lacks. The fields before that point are positional columns. Every rule
above applies to them, including nested columns, the `id` modes and the
one-column lookalike quoting, which counts positional columns only. A
table with no sparse field is the same in both versions.

When a field is sparse, the header ends with the literal marker cell
`name=value`, after the positional columns. The marker comes after `@key`
in a keyed table. There may be no positional columns, so the header may be
`name=value` alone. Each row writes its positional cells, then one
`name=value` cell for each later field the row has. Those cells follow
header order, which is also the row's own key order. An absent field
writes nothing. A row with no positional columns and no named cells is an
empty line.

A name is one field, never a path. It is bare when it is a simple key with
no dot. Otherwise it is a JSON string, as in `"a.b"=1`. The value follows
the ordinary typed cell rules and is never empty. Named values are never
flattened, so an object value is a JSON cell, as in `o={"x":1}`. A
positional first `id` column is the only `id` mode. A sparse `id` field is
an ordinary named cell, as in `id=1`.

Table selection and fallback are unchanged. The 1.1 table must still be
strictly shorter than compact JSON. Named cells can be longer than empty
cells, so a few lists that are tables in 1.0 stay compact JSON in 1.1, and
the reverse.

### Path entries (format 1.2)

An entry with a nonempty object value may expand into one entry per
member, in member order. Each member's name is the full parent name,
then `/`, then the member key. An entry can hold a scalar, compact JSON,
a list table or a keyed table. A member with a nonempty object value
can expand again. An empty object stays `{}`.

Write each path segment with the root key rule. Use a bare key when it
matches the simple key pattern and a JSON string otherwise. A slash
inside a JSON string belongs to that key. For example, `"a/b": 1`
writes the single key `a/b`, and `"a/b"/c: 1` writes field `c`
inside that key. A dot in a bare entry key is literal. Dots in table
headers still follow the header rules.

Compare the complete 1.1 entry with the expansion, using the entry's
full name for both. The 1.1 entry uses the ordinary 1.1 selection rules,
with the full name in place of the root key. The expansion joins the
selected entries of the members with LF, with no added final LF.
Measure both candidates in UTF-8 bytes, including names, counts,
headers, rows and line breaks. Choose the expansion only when it is
strictly smaller. A tie keeps the 1.1 entry. This comparison works
from the leaves up.

For a root object, join the selected entries with LF to form the path
candidate. Compare the whole candidate with the format 1.1 text in UTF-8
bytes. Write the path candidate only if it saves at least 256 bytes.
Otherwise write the format 1.1 text. The rules line costs tokens, so a
small saving in data can increase the total prompt tokens.

In 1.5, finish the 1.4 document first, applying the path margin with the
1.4 rules. Keep the resulting entry paths fixed when building the child
table candidate. Apply a separate 256-byte margin to the two complete
documents. Write the child table candidate only if it saves at least 256
UTF-8 bytes over the exact 1.4 text. Otherwise write the exact 1.4 text.
Both comparisons count data bytes and exclude the rules line. Neither
comparison needs a tokenizer.

An entry name has at most 8 path segments, including the root key.
At the eighth segment use the 1.1 entry. Table rules inside that
entry still apply, including the separate limit on header paths.
Path entries never occur inside a table, JSON cell or root array.

### Sparse tables (format 1.3)

Let `k` be the number of header fields to write as positional columns,
before expanding nested columns. Consider every `k` from the first sparse
field's zero-based index through the field count, inclusive. With no sparse
fields, use the field count. For each candidate, write the first `k` fields
as positional columns and the remaining fields as named cells. An absent
positional field writes an empty cell. Omit `name=value` when there are no
named fields.

Measure each candidate in UTF-8 bytes across the header and rows, including
tabs, LF and any markers. A candidate with both empty positional and named
cells must save at least 256 bytes over the 1.2 split. The mixed layout needs
both rule sentences, and a smaller byte saving can still cost more prompt
tokens. Among eligible candidates, choose the fewest bytes. On a tie choose
the smaller `k`. Apply the ordinary table selection and JSON fallback to the
chosen table.

A nested column flattens when every row has the object (the existing rule),
or when at least two rows have it and every present value is an object with
the same non-empty key list. Apply it at every nesting level, counting rows
where that sub-object is present. A single present object saves little and
the shortest form would collide with an existing rejection.

The keys of all present objects must be in the same order. An absent object
writes empty cells for all its descendant columns. An all-empty group leaves
the object absent. A present object supplies every cell in its group. Named
cells still hold their objects in JSON.

Path selection uses the same procedure and 256-byte margin as 1.2. Use the
1.3 table rules for each entry, including the baseline without path entries.

### Break rows (format 1.4)

Choose tables, splits and path entries using the 1.3 rules before
considering any break rows. Use the 1.3 bytes for those comparisons.
Count the positional columns after flattening nested columns. Write a
row entirely as named cells when all of the following hold:

- The table is a list table with at least four positional columns.
- The row lacks the first positional column's value.
- Twice the number of filled positional cells is less than the number of
  positional columns.
- The row has at least one field and fewer fields than positional columns.
  Count the row's own keys for this check.

Write one `name=value` cell for every field in the row's own key order.
The same name and value rules as in "Named cells" apply, including for
objects and fields after the split. The row has no positional cells.
Add the `name=value` marker to the header when the table has any such
row, even when the split has no named fields.

After selecting the break rows, drop any positional column that no
positional row fills. Drop these columns together only if every break
row still has fewer cells than the reduced positional width. Otherwise
keep every column. Select the break rows once using the original header.

In a list table with a break row, label a remaining positional column
after the first if either condition holds:

- At least one break row carries the column's field. For a nested column,
  the break row must carry the same path in its object. A quoted literal
  dotted key and an unquoted dotted path are distinct.
- The column has filled positional cells and every one holds a JSON
  number. Ignore absent cells. Numeric strings do not qualify.

The first column is always unlabeled.
Write each filled cell in a labeled column as the exact header
cell followed by `=` and the usual encoding of the value. Leave empty
cells empty. A string `index=9` in a labeled `index` column is written
`index=index=9`. In a different unlabeled column it stays bare. Quote a
string in an unlabeled column if its bare form starts with that column's
own header followed by `=`. The quotes distinguish the string from a label.

Tables without break rows keep their 1.3 form, including keyed tables.

### Child tables (format 1.5)

Start with the 1.4 document. Consider a root list or list entry with at
least two object rows, including a list that stayed compact JSON in 1.4.
Also consider each keyed table chosen by 1.4. A child table can itself
have child columns. The root or entry table has indent zero. At indent
three, all lists stay JSON cells.

A direct field is eligible if every present value is a list or null.
Collect the rows of its nonempty lists of objects in parent row order.
Within a list, keep the original order. The collected rows must admit
one shared 1.4 header. One collected row is enough. With only one row,
there are no dotted columns. A collection with no fields stays JSON.

Plan the parent with a temporary numeric zero in each cell that would
hold a nonempty child group. Use 1.4 header order, splits, dotted columns,
break rows and labels. Drop all proposed child columns that fall outside
the positional header or whose group belongs to a break row. Replan with
their original values. Repeat until no proposal is dropped. Keep the
ordinary 1.4 form of the block if it has no remaining child columns.

Append `[]` to each child heading, outside any JSON quotes. Keep the
column's position. Write its shared header one ASCII space deeper than
its parent header. If the child header declares children of its own,
write those headers next. Write sibling headers in parent header order.

Write each nonempty child group immediately after its parent row, one
space deeper. Omit that group's whole cell, including its separator,
from the parent row. The outer count still counts only parent rows. For
several child columns, begin each nonempty group with a tag at the same
indent as its rows. The tag is a tab, one space and the parent heading
without `[]`. Emit sibling groups in header order. Use indent alone when
the parent table has one child column.

A row without a group for a child column keeps its ordinary cell. An
absent positional field has an empty cell. An empty list writes `[]`.
Null writes `null`. A list of scalars or mixed values stays compact JSON.

To read a table, collect each row's child groups and restore their omitted
slots before applying the 1.4 row width rules. An empty row with every
slot supplied by a group starts with zero cells. Decode all collected rows
under each shared header together. Break rows and labels therefore apply
across groups. Put each group in its restored field position to preserve
key order. The JSON depth limit of 500 still applies.

## Grammar

The following describes the line framing. Cell and selection rules above
also apply. A count is a base-10 integer from 2 through 9007199254740991,
with no leading zero. `LF` is a line feed and `TAB` is a tab.

```text
document    = "{}" | compact-array | root-table | fields
root-table  = "[" count "]" LF header (LF row){count}
            | "[" count "]" LF named-header (LF named-row){count}
fields      = field (LF field)*
field       = key ": " cell
            | key "[" count "]:" LF header (LF row){count}
            | key "[" count "]:" LF named-header (LF named-row){count}
            | key "{" count "}:" LF "@key" TAB header (LF keyed-row){count}
            | key "{" count "}:" LF "@key" TAB named-header (LF keyed-named-row){count}
header      = column (TAB column)*
named-header = [header TAB] "name=value"
column      = quoted-key | segment ("." segment)*
row         = optional-cell (TAB optional-cell)*
keyed-row   = entry-key TAB row
named-row   = row (TAB named-cell)* | [named-cell (TAB named-cell)*]
keyed-named-row = entry-key [TAB row] (TAB named-cell)*
named-cell  = name "=" cell
name        = segment | quoted-key
```

`key` is a simple key or JSON string. `segment` is a simple key without
a dot. A quoted column always names one literal field. In a named row, the
items are one cell per positional column, then the named cells. The first
`named-row` form applies when the header has positional columns. The second
applies when the header is `name=value` alone. Starting in
1.3 the positional cells may be empty. A blank named row holds zero cells
when there are no positional columns and one empty cell when there is one.
In 1.4, a list table header ending in `name=value` can also use the
second `named-row` form for a nonempty row with fewer cells than its
positional column count. In such a table, a labeled column uses
`column "=" cell` for each filled positional cell. There is no format switch or reader for
uncounted tables.

Starting in 1.2, replace the leading `key` in each `field` alternative with
`entry-name`.

```text
entry-name = key ("/" key){0,7}
```

In 1.5 a table block uses the following framing. `SP` is one ASCII space.
`indent(d)` is exactly `d` copies of `SP`. Each `child-header` and `group`
uses the next depth. Each marked column declares one shared header.
Each `row-at` uses the 1.4 row form with the cells and separators for its
groups omitted. Only depth zero may use `@key` or a table count.

```text
table-block   = header-at(0) (LF row-at(0)){count}
header-at(d)  = indent(d) headings (LF child-header(d+1))*
headings      = ["@key" TAB] (column-at (TAB column-at)* [TAB "name=value"] | "name=value")
column-at     = column | direct-column "[]"
direct-column = segment | quoted-key
child-header(d) = header-at(d)
row-at(d)     = indent(d) row-body (LF group(d+1))*
group(d)      = [indent(d) TAB SP direct-column LF] row-at(d) (LF row-at(d))*
```

The tag is required when the parent declares several child columns and
is forbidden for a single child column. A group has at least one row.
Each declared header must supply at least one row across all its groups.
Headers and groups follow the column order, with at most one group per
column per parent row. `d` may range from zero through three.

## Decoder

Rejected text raises `SyntaxError` in JavaScript and `ValueError` in Python.
Invalid values passed to the encoder raise `TypeError` in both packages.

The decoder accepts only the encoder's canonical output. It parses JSON
with JSON.parse and never evaluates text. It rejects duplicate keys and
extra cells. It rejects missing or extra rows, invalid counts, missing
`@key` markers, duplicate entry keys, unsafe entry keys, duplicate header
paths and paths that are prefixes of another path. It rejects empty or
invalid path segments. Quoted literal dotted keys and nested paths remain
distinct. It re-encodes its result to reject noncanonical input,
duplicate nested keys included. Properties are defined as own data, so
`__proto__` and `constructor` cannot change an object's prototype. The
depth limit also applies to JSON cells. The same input always gives
byte-identical output.

In particular, a decoder must reject extra whitespace, an added final LF,
unneeded quotes or escapes, alternate number spellings, and a JSON fallback
where the encoder would choose a table. It must also reject a table where
the encoder would choose JSON. An LF that represents an absent final
one-column cell is data and must be kept. A decoder may implement canonical
validation without calling an encoder, but must accept the same texts.

A header whose last cell is `name=value` marks a named table. Before 1.3,
a decoder must reject an empty positional cell in a named table. In all
versions it must reject a named cell without `=`, a bare name
that is not a simple key without a dot, an empty value, a field named twice
in one row, named tail cells out of header order and a marker the encoder
would not write. A 1.4 decoder reads a short row of a named list table
entirely as named cells and builds the object in cell order. It must
reject the short form unless the encoder would choose it for that row.
If a list table has a short row, the decoder recognizes a label by the
cell's own header followed by `=`. It rejects that prefix in the first
column. Elsewhere it strips one such prefix before decoding the value.
The canonical re-encode check enforces which columns need labels. It
rejects missing labels, labels on columns that do not qualify, and
columns the encoder would drop.

Starting in 1.2, the decoder builds objects for the parent segments of a path. The
first occurrence of a parent places it in member order, subject to the
array-index order in "Data". Reject a duplicate path and any path that
tries to enter a complete scalar, JSON or table entry. Reject assigning
a complete entry where a path already built an object. Reject paths
longer than eight segments and paths with missing or invalid keys.

All the entries under an expanded parent form one contiguous group,
including the rows of its tables. A decoder rejects interleaved groups.
A 1.4 decoder requires a document with a path entry to match the canonical
1.4, 1.3 or 1.2 encoding of its value. A document without a path entry must
match the canonical 1.4, 1.3, 1.1 or 1.0 encoding. Older decoders omit
the versions newer than themselves. These checks reject noncanonical
splits, partial empty nested groups and path documents that fall short of
the byte margin.

## Write profile

Use the write profile when code supplies the columns and a model writes
the records. The profile takes a separate column list and answer. The
canonical decoder follows the rules in “Decoder”. Format versions 1.0
through 1.5 and `RULES` retain their existing meaning.

JavaScript exports `writePrompt(columns)` and `readRows(text, columns)`.
Python exports `write_prompt(columns)` and `read_rows(text, columns)`.
The prompt helper returns one string. It describes the paths and types in
column order, asks for rows and an end line, and ends with the column paths
joined by tabs on a header line. The reader returns a list of records.
Both functions raise `SyntaxError` in JavaScript or `ValueError` in
Python for invalid columns. The reader uses the same error type for an
invalid answer.

### Columns

Supply at least one column. Each column has a `path` string and a `type`
of `string`, `number` or `boolean`. Each `path` has one or two segments
joined by a dot. Segments match `[A-Za-z_$][A-Za-z0-9_$-]*`. A two-segment
path names a field in an object. Every path is unique. A top-level
field and an object cannot share a name. Paths are case-sensitive.

All rows use the same columns and types. A record can omit any field.
When all cells for an object are absent, omit the object. A present child
places its parent in field order, and later children follow column order.
Create fields as own data, including `__proto__` and `constructor`.
The profile supports flat records and one level of nested objects. Lists
inside records, keyed maps, deeper nesting and columns that change type
are outside its scope.

### Answer grammar

```text
answer      = (body | fence-open EOL body EOL "```") EOL*
body        = (row EOL)* "END_ROWS" EOL*
row         = optional-cell (TAB optional-cell)*
optional-cell = "" | text-cell | number-cell | boolean-cell
text-cell   = json-string " "* | bare-text
number-cell = ["-"] ("0" | nonzero-digit digit*) ["." digit+]
              [("e" | "E") ["+" | "-"] digit+]
boolean-cell = "true" | "false"
fence-open  = "```" [language-tag]
```

`EOL` is LF or CRLF, and `TAB` is a literal tab. A bare CR is invalid.
`digit` is an ASCII digit `0` through `9`, and `nonzero-digit` is `1`
through `9`. `json-string` is a JSON string. `bare-text` is any nonempty
text without a tab, CR or LF that does not start with a double quote.
A language tag is one or more ASCII letters, digits, underscores or
hyphens. An optional code fence must start on the first line. Its opening
and closing lines have no padding. Only empty lines may follow the end
line or the closing fence. An empty line before `END_ROWS` is a row with
one absent cell. A fence line cannot appear among the rows.

Write exactly one row per record and one cell per column, in column order.
Keep trailing tabs for trailing absent cells. Leave the header out of the
answer. The reader treats every line before the end line as a data row.
A line equal to the header can still be a valid row if its cells fit the
declared types.

`END_ROWS` must appear on its own line, with no padding. Zero records use
the end line alone. Quote a single text cell equal to `END_ROWS` or a
fence line so it can be read as data.

An empty cell means the field is absent. In a `string` column, `""`
means empty text. Text containing a tab, CR or LF requires a JSON string.
Write text containing a double quote as a JSON string too. A text cell
that starts with a double quote must parse in full as one JSON string.
Spaces may follow its closing quote. Any other text cell is bare text.
The reader keeps bare text as given, including spaces, double quotes
after the first character, and text that looks numeric or boolean.

A `number` cell follows the JSON number grammar above, with no
whitespace. Its value is the nearest binary64 value, which must be
finite. A zero value must be spelled without a minus sign and with only
zero digits, such as `0`, `0.0` or `0e5`. So negative zero is invalid in
any spelling, and so is a nonzero spelling that rounds to zero, such as
`1e-325`. A `boolean` column accepts exactly `true` and `false`. Quotes
and type coercion are invalid in both types.

### Examples

The answer column shows JSON strings so that tabs, line endings, spaces
and quotes are visible. `s`, `n` and `b` after a path stand for `string`,
`number` and `boolean`.

| Rule | Columns | Accept | Reject |
| --- | --- | --- | --- |
| Each row has the declared width and order. | `label:s, qty:n` | `"pear\t2\nEND_ROWS"` | `"2\tpear\nEND_ROWS"` or `"pear\nEND_ROWS"` |
| The answer contains data rows only. | `label:s, qty:n` | `"pear\t2\nEND_ROWS"` | `"label\tqty\npear\t2\nEND_ROWS"` |
| The exact end line is required, including for zero rows. | `label:s` | `"END_ROWS"` | `""` or `"pear\nEND_ROWS "` |
| Only empty lines may follow the end. | `label:s` | `"pear\nEND_ROWS\n\n"` | `"END_ROWS\npear"` or `"END_ROWS\n "` |
| One enclosing fence is allowed. | `label:s` | `"```tsv\npear\nEND_ROWS\n```"` | `"```\npear\nEND_ROWS"` or `"```\n```tsv\npear\nEND_ROWS\n```\n```"` |
| LF and CRLF delimit lines. | `label:s` | `"pear\r\nEND_ROWS\r\n"` | `"pear\rEND_ROWS"` |
| An empty cell is absent. Empty text uses quotes. | `label:s, qty:n` | `"\t\n\"\"\t\nEND_ROWS"` gives `{}` then `{"label":""}`. | `"\"\"\nEND_ROWS"` omits the second cell. |
| A blank one-column row represents a record. | `label:s` | `"\nEND_ROWS"` gives `[{}]`. | `"\t\nEND_ROWS"` |
| Reserved one-column lines require quotes as text. | `label:s` | `"\"END_ROWS\"\n\"```tsv\"\nEND_ROWS"` | `"END_ROWS\nEND_ROWS"` |
| Tabs and line breaks in text use JSON strings. | `label:s` | `"\"a\\tb\\nc\\\"d\"\nEND_ROWS"` | `"a\tb\nEND_ROWS"` |
| A cell that starts with a double quote must parse in full as a JSON string. | `label:s` | `"\"a\"\nEND_ROWS"` | `"\"a\nEND_ROWS"` or `"\"a\"x\nEND_ROWS"` |
| Any other text cell is bare text, quotes included. | `label:s` | `"5\" pipe\n \"a\"\nEND_ROWS"` gives `{"label":"5\" pipe"}` then `{"label":" \"a\""}`. | `"\"5\" pipe\nEND_ROWS"` |
| The column type gives the cell its meaning. | `label:s, flag:b` | `"42\tfalse\nEND_ROWS"` gives `{"label":"42","flag":false}`. | `"42\t\"false\"\nEND_ROWS"` or `"42\tFalse\nEND_ROWS"` |
| Numbers use the JSON number grammar and a finite value. | `qty:n` | `"1000\n1.50\n1e3\n1E3\n1e21\n0.0\nEND_ROWS"` | `"01\nEND_ROWS"`, `"+1\nEND_ROWS"`, `".5\nEND_ROWS"`, `"1.\nEND_ROWS"`, `"NaN\nEND_ROWS"`, `"Infinity\nEND_ROWS"` or `"1e999\nEND_ROWS"` |
| Zero has no minus sign, and a nonzero spelling cannot round to zero. | `qty:n` | `"0\n0e5\nEND_ROWS"` | `"-0\nEND_ROWS"`, `"-0.0\nEND_ROWS"`, `"-0e5\nEND_ROWS"` or `"1e-999\nEND_ROWS"` |
| An object appears when at least one child is present. | `address.city:s, address.zone:n` | `"Paris\t\n\t\nEND_ROWS"` gives `{"address":{"city":"Paris"}}` then `{}`. | `"Paris\nEND_ROWS"` leaves out the zone cell. |

| Column rule | Accept | Reject |
| --- | --- | --- |
| At least one column, with a supported type. | `name:s` | An empty list, or `name:array` |
| A path has one or two valid segments. | `name:s, address.city:s` | An empty path, `.city`, `street name` or `a.b.c` |
| Each path is unique. | `address.city:s, address.zone:n` | `address.city:s, address.city:n` |
| A parent name cannot also be a field. | `address.city:s, zone:n` | `address.city:s, address:s` |
| Property names are own fields. | `__proto__.flag:b, constructor:s` | `__proto__.flag:b, __proto__:s` |

## Log

A Terset Log is an append-only list of records for prompts that grow over
time. It is one header line that fixes the columns, then zero or more rows
in the write profile cell syntax. It has no `[N]` count, so adding a row
never rewrites earlier bytes. Every valid log is a byte prefix of the log
after any append. A prompt that starts with the log keeps its cached
prefix as the log grows.

The Log has its own version, Log version 1, written as the `@log` marker.
It is separate from format versions and from package versions. Format 1.0
through 1.6 text and the write profile keep their meaning. Log text is not
a format document, and `decode` does not read it. Log version 1 freezes
the header grammar, the canonical rows, the append and slice results and
the error codes below. Error message wording, package APIs and the log
rules in "Log rules guidance" are outside the freeze. The Log suite lives
in `conformance/log/`.

### Log header

```text
log         = header LF (row LF)*
header      = column (TAB column)* TAB marker
marker      = "@log" [":" flags]
flags       = "trim" ["," "bool01"] | "bool01"
column      = path ":" type ["?"] [template] [default]
path        = segment ["." segment]
segment     = (letter | "_" | "$") (letter | digit | "_" | "$" | "-")*
type        = "string" | "number" | "boolean"
template    = "~" [value] "*" [value]
default     = "=" (value | number-value | "true" | "false")
value       = bare-value | json-string
```

`TAB` is a literal tab and `LF` is U+000A. `letter` is an ASCII letter and
`digit` is an ASCII digit. `number-value` is a canonical number spelling.
`bare-value` and `json-string` are defined after the modifier table. A
default uses the form for its column type. The marker is always the last header cell, so
column `i` of the header describes cell `i` of each row. Paths follow the
write profile column rules: at least one column, one or two segments,
unique paths, and no name that is both a field and a parent.

Modifiers follow the type in this fixed order:

| Modifier | Meaning | Allowed on |
| --- | --- | --- |
| `?` | The column accepts `null`, written as the bare cell `null`. | Every type |
| `~p*s` | Prefix `p` and suffix `s` wrap every non-default text value in the column (a blank cell returns any `=v` default unchanged, even without `p` or `s`). At least one side is nonempty. An empty side is written as nothing. | `string` |
| `=v` | A blank cell means the value `v`. The record must not omit the field. | Every type |
| `@log:trim` | Rows omit trailing empty cells. | Marker |
| `@log:bool01` | Boolean cells are `1` and `0`. | Marker |

A `number` default uses the canonical number spelling from "Lines and
cells", so `-0`, `1.50` and `1e3` are invalid defaults. A `boolean`
default is `true` or `false`, even with `bool01`. A `string` default or
affix is a value. A bare value is nonempty text without troublesome
characters or edge whitespace, does not start with a double quote, and
contains no `*` or `=`. Any other text is written as a compact JSON string
and is valid only when it is not a bare value. Empty text is `""` as a
default and nothing as an affix. A header value cannot contain lone
surrogates. So each column list has exactly one header line, and a
writer derives it from the columns alone.

### Log framing

Every line ends with LF, including the last one. A log with no rows is the
header line and its LF. CR is invalid anywhere in a log, and empty text is
not a log. Every line after the header is a row, including an empty line.
There is no byte order mark.

### Log rows

A canonical row has one cell per column, in column order. The cell for a
field is:

1. Empty when the field is absent.
2. Empty when the value equals the column default. The full value is
   compared, before the prefix and suffix are removed. A value equal to
   the default needs no prefix or suffix, so a `~id-*=none` column writes
   `none` as an empty cell. The type checks in rules 3 to 6 come first, so
   a negative zero is invalid even under a default of `0`.
3. `null` for null in a nullable column.
4. For a `number`, the canonical number spelling. Negative zero, NaN and
   infinities cannot be written.
5. For a `boolean`, `true` or `false`, or `1` or `0` with `bool01`.
6. For a `string`, the value with its prefix and suffix removed. Any value
   other than the default must start with the prefix and end with the
   suffix without overlap.
   The rest is written bare when it is nonempty, does not start with a
   double quote, has no troublesome characters, and is not `null` in a
   nullable column. Otherwise it is a compact JSON string. Edge whitespace
   stays bare.

With `trim`, trailing empty cells and their tabs are dropped, so a record
with no fields is an empty line. Last, when the whole row would be
`END_ROWS`, `---`, or a fence line of three backticks followed by zero or
more ASCII letters, digits, underscores or hyphens, its first cell is
written as a compact JSON string. A row that is not canonical is invalid,
even when it reads to the same record.

A reader reads each cell with the write profile cell rules. An empty cell
gives the column default or leaves the field absent. A `null` cell in a
nullable column is null. A text cell gets its prefix and suffix back,
including `""`, so `""` in a `~id-*` column is `id-`. Records build objects
as the write profile does.

### Log errors

A log reader checks in this order and reports the first failure:

| Order | Code | Failure |
| --- | --- | --- |
| 1 | `empty` | The text is empty. |
| 2 | `line-ending` | The text contains CR. |
| 3 | `unterminated` | The text does not end with LF. |
| 4 | `header` | A header cell breaks the grammar or is not in canonical spelling, or the marker is missing or not last. |
| 5 | `schema` | Two columns share a path, or a name is both a field and a parent. |
| 6 | `width` | A row has the wrong number of cells, or more cells than columns with `trim`. |
| 7 | `cell` | A cell is invalid for its column under the write profile rules. |
| 8 | `canonical` | A row reads, but writing its record gives different bytes. |

Checks 1 through 5 cover the whole text and the header line, and they
run first. Then rows are checked first to last. Each row runs checks 6, 7
and 8, reading its cells left to right, before the next row starts. So
the first failing row decides the code. In a one-column `number` log with
the rows `1.0` and then `1`, a tab and `2`, the first row fails with
`canonical` before the second row is checked for `width`.

Appending adds `record` for a record that cannot be written and `answer`
for a model answer the write profile reader rejects. Slicing adds
`argument` for invalid slice parameters. Creating a log from a column list
reports `schema` for any invalid column or options, including a negative
zero default and a lone surrogate in a default, prefix or suffix. Each entry point first
reads the whole existing log, so an invalid log fails with its own code
before any other check.

### Log append

To create a log, write the header line for the columns and the `trim` and
`bool01` options, then LF. Appending records writes one canonical row and
LF per record after the existing text. The result is the old text
followed by the new lines, byte for byte. If any record cannot be written,
the append fails as a whole with `record`. A record cannot be written
when it is not an object, has a field with no column, has an empty nested
object, has a value of the wrong type, has negative zero, NaN or an
infinity, has null in a column that is not nullable, omits a field that
has a default, or has text other than the default without the column
prefix and suffix. Own keys are matched exactly: a top-level key must be
a one-segment path or the parent of a two-segment path, and a literal
key `a.b` has no column even when the nested path `a.b` exists. The
default is always writable, as an empty cell, even when it lacks the
prefix or suffix. So with `id:string~id-*=none`, appending
`{ "id": "none" }` or the blank answer row both add an empty row.
Appending zero records returns the log unchanged.

Appending a model answer reads it with `readRows` using the log columns,
the log `trim` and `bool01` options and the end line `END_ROWS`. Then it
appends each record as above. So an answer may use CRLF, a code fence,
`1.50`, an explicit default, or a trailing space after a JSON string, and
the log still gets canonical rows. A prompt for that answer can come
from `writePrompt(columns, { trimTrailingTabs, shortBooleans })` with
the log options.

### Log slices

A slice keeps the header line byte for byte and selects whole rows in
order:

| Slice | Rows kept |
| --- | --- |
| `{ "kind": "head", "count": n }` | The first `n` rows, or all rows when there are fewer. |
| `{ "kind": "tail", "count": n }` | The last `n` rows, or all rows when there are fewer. |
| `{ "kind": "range", "start": a, "end": b }` | Rows `a` through `b - 1`, counted from 0, after clamping `a` and `b` to the row count. |

`n`, `a` and `b` are nonnegative safe integers, and `a` is at most `b`. A
slice object with another kind, a missing or extra field, or any other
value fails with `argument`. Each kept row keeps its LF, so a slice is a
valid log and an empty slice is the header line alone.

### Log rules guidance, 2026-12-08

This section is outside the Log freeze. Log rules depend only on the
header line. Appends never change them, so a prompt framed as rules, then
the log, then the instruction keeps one stable prefix. Put the log after
the rules and any fixed system text, and put the changing instruction or
the new answer request after the log.

`rulesFor(text)` in JavaScript and `rules_for(text)` in Python are the
entry point for Log rules too. When the last tab-separated cell of the
first line starts with `@log`, the text is a log. The helper then reads
only the header line with the Log header and schema checks, raises the
same error type as for invalid format text when they fail, and returns
the Log rules below instead of the format rules. Rows and later lines do
not change the result. Any other text follows "Rules guidance".

The Log rules join these sentences in order with single spaces. Each
sentence appears only when its trigger holds:

| Order | Trigger | Sentence |
| --- | --- | --- |
| 1 | Every log | The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type. |
| 2 | Every column lacks `=v` | Empty cells mean absent. |
| 3 | Some columns have `=v` and some do not | An empty cell means absent, unless its column has a default. |
| 4 | Any `string` column | A text cell that starts with a double quote is a JSON string. |
| 5 | Any dotted path | Header a.b is field b in object a. |
| 6 | Any `?` column | path:type? accepts null. |
| 7 | Any `~p*s` column | path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default. |
| 8 | Any `=v` column | path:type=v means a blank cell is v. |
| 9 | The `trim` flag | With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one. |
| 10 | The `bool01` flag | With bool01 in the marker flags, boolean cells are 1 for true and 0 for false. |

Sentences 2 and 3 never appear together, and neither appears when every
column has a default. So a blank or missing cell always has one meaning:
the column default when the column has one, and absent otherwise. The
flag sentences hold for `@log:trim`, `@log:bool01` and
`@log:trim,bool01` alike. Log rules fixtures belong with the package
tests and stay out of `conformance/log/`.

## Limits

Header paths have at most 8 segments. Deeper object values stay JSON cells
at the eighth segment. Decoders reject longer paths before reading rows.

Numeric negative zero is rejected. The root is at depth 0. Each object
field or array element adds one, including scalar leaves. Depth 500 is
allowed and depth 501 is rejected. Table framing does not reset depth.
Text `"-0"`, lone surrogates, 100 kB strings and 5,000 rows round-trip. Large
finite numbers keep their IEEE-754 value. Precision lost before encoding
cannot come back. NFC and NFD text stay different code units, in values and
in keys. Available memory and runtime stack limits also constrain input size.

## Rules guidance, 2026-11-29

This section is outside the format freeze. No legend is written into the
data. The package exports `RULES` for the default format in a shared
system prompt. Use the fitted rules for child tables.

> Tables use tab-separated headers and rows. Empty cells mean absent. After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. A row with fewer cells than the header lists all its fields as name=value. JSON quotes distinguish numeric, boolean or null text from scalars. Nested cells use JSON. A leading bare id header marks string IDs. name{N} has N entries; the @key column holds each entry's key and is not a field. Header a.b is field b in object a. Key a/b is field b in object a. A cell written as name=value under its own column belongs to that column.

`rulesFor(text)` in JavaScript and `rules_for(text)` in Python return only
the sentences whose constructs appear in canonical encoded text. Sentences
keep this order and join with single spaces:

| Order | Trigger | Sentence |
| --- | --- | --- |
| 1 | Any table | Tables use tab-separated headers and rows. |
| 2 | Any empty table cell, excluding the string id column, or any break row written entirely as named cells | Empty cells mean absent. |
| 3 | Any table header that ends with `name=value` | After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. |
| 4 | Any break row written entirely as named cells | A row with fewer cells than the header lists all its fields as name=value. |
| 5 | Any table cell, named or labeled value, or entry value that starts with a double quote | JSON quotes distinguish numeric, boolean or null text from scalars. |
| 6 | Any table cell or named or labeled value that starts with `{` or `[` | Nested cells use JSON. |
| 7 | A list table whose first header is bare `id` | A leading bare id header marks string IDs. |
| 8 | Keyed table with its `@key` header | name{N} has N entries; the @key column holds each entry's key and is not a field. |
| 9 | Unquoted dotted header path in either table kind | Header a.b is field b in object a. |
| 10 | Slash between keys in an entry name | Key a/b is field b in object a. |
| 11 | Any positional cell written with its column label | A cell written as name=value under its own column belongs to that column. |
| 12 | Any child column | For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent’s list cell. |
| 13 | Any child group tag | With several child columns, a tab and space mark the child field before its rows. |
| 14 | Any constant column (`col==v`) | col==v is constant for all rows (omitted). |
| 15 | Any sequence column (`col+=s[,d]`) | col+=s[,d] generates a sequence by d (default +1, omitted). |
| 16 | Any string template column (`col~p*s` or `col~p*m*s`) | col~p*s (or col~p*m*s with left\|right) wraps cells as text. |
| 17 | Any default value column (`col=v` or `col~p*s=v`) | col=v sets blank default v. |
| 18 | Any nullable nested column (`a?.b`) | a?.b=null sets a to null. |

Cells in a leading bare `id` column are raw strings and do not trigger
sentences 5 or 6. Entry keys in the `@key` column are bare text and do not
trigger them either. Quoted header names and quoted names in named cells do
not trigger sentence 5. Entry names with a slash inside a quoted key do
not trigger sentence 10. JSON entries and root JSON arrays do not trigger
sentence 6. Text with no trigger returns
the empty string `""`. Invalid format text raises the same error as
`decode`. Text whose first line ends with a Log marker follows "Log rules
guidance" instead.
A sender may use `RULES` for default output or send the fitted line
returned for any encoded text. Rules fixtures stay in `packages/terset/tests/rules-cases.json`
and are separate from the frozen conformance suite.
