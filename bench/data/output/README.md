# Output test freeze

The 60 tasks cross four shapes, three record counts (5, 25 and 100), and
five seeds (`20261130`, `20261131`, `20261132`, `20261133`, `20261134`).
The generator uses a 32-bit linear congruential generator. Each task has
invented records and the sentences that describe them. The shapes are even
records, missing notes, awkward notes, and a nested address.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/output/freeze.ts` | 4109 | 5b55ecbbafc43b10a93432fb7d827be942e73bf6af912647587f6808b30573ab |
| `tasks.json` | 413706 | 9ca54a7a2065ccc3822ffb7f56af0f2a5ee951a7289f2bca5f787ada236c806b |

Regenerate from the repository root with `pnpm --dir bench output:freeze`.

## Prompts

The user message is the task's `input` verbatim in every arm. The system
message starts with the shared text, then a blank line and the arm text.
In the rows prompt, `{{header}}` is replaced by the task's column paths
joined by tabs. The end line is `END_ROWS`.

### Shared

```text
Write the records in the order given, with fields in the order described. Keep values and types. Omit absent fields. Return only the answer.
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
Write one tab-separated row per record using the columns below, without repeating the header, then write END_ROWS on its own line. Keep absent cells blank, write "" for empty text, and use JSON quotes to escape text when needed.
{{header}}
```

## Models and pass rule

The measured models are `claude-opus-5-5` and `gpt-6.2-sol`. Each call has
an output cap of `8192` tokens. This rule was frozen before any measured call.

On each model, rows may miss at most one more task than JSON out of 60 on exact match, and rows must use at least 20% fewer output tokens than JSON.
