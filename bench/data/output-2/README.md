# Output test freeze, round two

The 60 tasks cross four shapes, three record counts (5, 25 and 100), and
five seeds (`20261201`, `20261202`, `20261203`, `20261204`, `20261205`).
The same generator makes even records, records with missing notes, records
with awkward notes, and records with a nested address.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/output/freeze.ts` | 5267 | 9e30ef868d1e72847d8495ea87a5e8d40f7bc507d312782c3cade4fa26ebcd22 |
| `tasks.json` | 416222 | 9852ab2cf2987d0f9f2e0a7820d4e657c2982ceb9ad7420b6c2fe5de563d5130 |

Regenerate with `pnpm --dir bench output:freeze:2`.

## Prompts

Every arm gets the task's `input` verbatim as the user message. The system
message joins the shared text and arm text with a blank line. The generator
replaces `{{fields}}` with the same field names and types in every arm. The
rows arm also replaces `{{header}}` with the column paths joined by tabs.
Its end line is `END_ROWS`.

### Shared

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

## Readers

Every arm accepts one enclosing code fence. The TOON arm uses version 4.4.0
with `strict: false`, and also reads records placed under one name, such as
`items[N]{...}:`. A 16-call smoke run showed that form, and the reader was
fixed before the measured run. The Terset arm tries the strict reader first. For plain
tables, it accepts four extra spellings. All four were seen in round-one
answers, and the reader was fixed before any round-two call.

- A JSON string cell means text, including text the encoder normally leaves bare.
- A short row may start with positional cells and use `name=value` for the
  remaining fields. Names must appear in the header.
- A row may add `name=value` cells after the header cells. A name the header
  does not have becomes a new field.
- A short row with no `name=value` cell leaves its last fields absent.

## Models and win rule

The models are `claude-opus-5-5` and `gpt-6.2-sol`. Each call has an output
cap of `8192` tokens.

On each model, Terset may have no more exact misses than JSON and no more than TOON out of 60, and Terset must use fewer output tokens than JSON and fewer than TOON.
