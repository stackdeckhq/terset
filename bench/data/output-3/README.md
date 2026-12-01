# Output test freeze, round three

The 60 tasks cover six shapes and three record counts (5, 25 and 100).
Every shape and size pair uses seeds `20261206`, `20261207` and `20261208`.
Seed `20261209` adds one task per shape. It goes at size 5 for even and
nested, 25 for missing and optional, and 100 for awkward and lookalike.
This gives 10 tasks per shape and 20 per size.

The four existing shapes are even records, records with missing notes,
records with awkward notes, and records with a nested address. The new
shapes are:

- **Optional.** Each record has an ID. The note (text), quantity (number)
  and active flag (true or false) can each be absent. Even the five-record
  tasks include a record with all three absent and a record with only the
  note present. The larger tasks cycle through all eight combinations.
- **Lookalike.** Every record has an ID and three text columns. Even the
  five-record tasks include all of these values as text: `42`, `007`,
  `1e3`, `-0`, `true`, `false`, `null`, empty text, text with leading
  or trailing spaces, text with a double quote inside or at the start,
  and `END_ROWS` in a multi-column row. In the input sentences, each
  nonempty value is shown as a JSON string and empty text is named
  explicitly.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/output/freeze.ts` | 8080 | c0afaffe65ab53495588244e5c52b692fed9dd5e8751d83e453ed3a7f62eae0a |
| `tasks.json` | 438665 | 40992429a10a554caa6786c2a0b9649320a70cfe8764c2e1d85513d09eec030d |

Regenerate with `pnpm --dir bench output:freeze:3`.

## Prompts

Every arm gets the task's `input` verbatim as the user message. JSON and
TOON join the round-two shared text and arm text with a blank line. They
replace `{{fields}}` with the task's field names and types.

The profile's entire system message comes from the package's
`writePrompt(task.columns)`. It already lists the fields and asks for
only the answer. The round-two shared text goes only to JSON and TOON.
The profile prompts below contain literal tabs on their last line.

### Shared text for JSON and TOON

```text
Write the records in the order given. Each record has these fields, in this order: {{fields}}. A dotted name is a field inside an object. Keep values and types. Omit absent fields. Return only the answer.
```

### JSON

```text
Return a JSON array of objects.
```

### TOON

```text
Return a TOON array of records.

TOON: Indentation-based. Arrays declare length and fields (e.g., items[N]{f1,f2}:). Rows use single delimiter. Values may be quoted. Keyed maps use key[N:]{fields}: with one `entrykey: values` row per entry. A tabular field may carry sub-fields, e.g. users[N]{name,address{city,country}}:.
```

### Profile

#### Even

```text
Write the records in the order given. The fields in order are id (text), quantity (number), active (true or false). A dotted name is a field inside an object.

Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.
id	quantity	active
```

#### Missing and awkward

```text
Write the records in the order given. The fields in order are id (text), quantity (number), active (true or false), note (text). A dotted name is a field inside an object.

Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.
id	quantity	active	note
```

#### Nested

```text
Write the records in the order given. The fields in order are id (text), quantity (number), active (true or false), address.city (text), address.zone (number). A dotted name is a field inside an object.

Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.
id	quantity	active	address.city	address.zone
```

#### Optional

```text
Write the records in the order given. The fields in order are id (text), note (text), quantity (number), active (true or false). A dotted name is a field inside an object.

Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.
id	note	quantity	active
```

#### Lookalike

```text
Write the records in the order given. The fields in order are id (text), label (text), note (text), code (text). A dotted name is a field inside an object.

Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Leave absent cells blank, keep trailing tabs, and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string. Return only the answer.
id	label	note	code
```

## Readers

JSON uses `JSON.parse`. TOON 4.4.0 uses `strict: false` and also reads
records under a single name, such as `items[N]{...}:`. The bench accepts
one enclosing code fence for JSON and TOON, as in round two.

The profile passes the answer text and the task's columns directly to the
package's `readRows(answer.text, task.columns)`. The package handles
fences and the `END_ROWS` line. All arms score the same expected
records in order, including field order and scalar types.

## Models and win rule

The models are `claude-opus-5-5` and `gpt-6.2-sol`. Each call has an output
cap of `8192` tokens.

On each model, the write profile may have no more exact misses than JSON and no more than TOON out of 60, and the write profile must use fewer output tokens than JSON and fewer than TOON.
