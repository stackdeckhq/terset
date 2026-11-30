# Output test freeze

The 60 tasks cross four shapes, three record counts (5, 25 and 100), and
five seeds (`20261130`, `20261131`, `20261132`, `20261133`, `20261134`).
The generator uses a 32-bit linear congruential generator. Each task has
invented records and the sentences that describe them. The shapes are even
records, missing notes, awkward notes, and a nested address.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/output/freeze.ts` | 4582 | 3e18e67418422820def126a7937cdd362d9c3acbe0220d6eb2eab5f35abda34d |
| `tasks.json` | 421329 | 550507bcc7b7c6ce2c6822a91c4b90479f4e2c43a1d8259926d49df0fd693fa0 |

Regenerate from the repository root with `pnpm --dir bench output:freeze`.

## Prompts

The user message is the task's `input` verbatim in every arm. The system
message starts with the shared text, then a blank line and the arm text.
In the shared text, `{{fields}}` is replaced by the task's fields with
their types, such as `id (text), quantity (number), active (true or false)`.
Every arm gets the same list. In the rows prompt, `{{header}}` is replaced
by the task's column paths joined by tabs. The end line is `END_ROWS`.

The awkward notes are text that looks like a number, an empty string, an
absent note, a comma, double quotes, a line break and a tab.

The scorer drops one code fence around an answer in every arm.

### Shared

```text
Write the records in the order given. Each record has these fields, in this order: {{fields}}. A dotted name is a field inside an object. Keep values and types. Omit absent fields. Return only the answer.
```

### JSON

```text
Return a JSON array of objects.
```

### Terset

```text
Return a Terset 1.5 list of records. Begin with [N] on its own line, where N is the number of records.

Tables use tab-separated headers and rows. Empty cells mean absent. After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. A row with fewer cells than the header lists all its fields as name=value. JSON quotes distinguish numeric, boolean or null text from scalars. Nested cells use JSON. A leading bare id header marks string IDs. name{N} has N entries; the @key column holds each entry's key and is not a field. Header a.b is field b in object a. Key a/b is field b in object a. A cell written as name=value under its own column belongs to that column.
```

### Rows

```text
Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Keep absent cells blank and write "" for empty text. Write text that contains a tab, a line break or a double quote as a JSON string.
{{header}}
```

## Models and pass rule

The measured models are `claude-opus-5-5` and `gpt-6.2-sol`. Each call has
an output cap of `8192` tokens. This rule was frozen before any measured call.

On each model, rows may miss at most one more task than JSON out of 60 on exact match, and rows must use at least 20% fewer output tokens than JSON.
