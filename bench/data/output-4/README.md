# Output test freeze, round four: read-back

Round four turns the output test around. The model reads records in one
format and writes them back as JSON. It measures whether a missing key,
empty text (`""`) and `null` stay apart.

The 60 tasks cover six shapes and three record counts (5, 25 and 100).
Every shape and size pair uses seeds `20261210`, `20261211` and `20261212`.
Seed `20261213` adds one task per shape, placed as in round three. This
gives 10 tasks per shape, 20 per size and 2,600 records. All records are
invented. Every record has a text ID, and every other field is flat.

- **Sparse.** The package README's "See it" shape: name, role, active,
  logins and note. Every fourth record has no role and has a note. Few
  other records have a note.
- **Absent.** Name, city, score and active. Each is a value or missing.
- **Empty.** Name, city and note. Each is a value or `""`.
- **Null.** Name, score and active. Each is a value or `null`.
- **Mixed.** Name and city are a value, missing, `""` or `null`. Score and
  active are a value, missing or `null`.
- **Adjacent.** Two text fields side by side, then a count. The pairs put
  a missing key next to `""` and next to `null`, in both orders. Even the
  five-record tasks hold those four pairs and a record with both missing.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `tasks.json` | 151344 | b9e0cae8ad394115864a7efd79bd4af4a2356e6eb1b9a8ef7ae1598db308de03 |

Regenerate with `pnpm --dir bench output:freeze:4`. The generator is
`bench/src/output/read-back.ts`.

## Arms

Each arm names the format the model reads. Every arm answers in JSON.

| Arm | Input |
| --- | --- |
| `read-json` | Compact JSON |
| `read-toon` | TOON 4.4.0 |
| `read-terset` | Terset `1.5` |
| `read-terset-omit` | Terset `1.5`, with one extra instruction line |

## Prompts

Every arm gets the same system message. It names no format and says
nothing about missing keys, empty text or null.

```text
The user message holds a list of records. Write the same records back as a JSON array of objects. Keep the record order, and keep every field and value exactly as given. Return only the JSON.
```

The `read-terset-omit` arm adds one line to it:

```text
The user message holds a list of records. Write the same records back as a JSON array of objects. Keep the record order, and keep every field and value exactly as given. Return only the JSON. For an absent field, omit the key, do not emit an empty string.
```

The user message is one primer line, a line break, then the records in
the arm's format.

The JSON primer:

```text
JSON (compact): Strict JSON without extra whitespace.
```

The TOON primer:

```text
TOON: Indentation-based. Arrays declare length and fields (e.g., items[N]{f1,f2}:). Rows use single delimiter. Values may be quoted. Keyed maps use key[N:]{fields}: with one `entrykey: values` row per entry. A tabular field may carry sub-fields, e.g. users[N]{name,address{city,country}}:.
```

The Terset primer is the package's `rulesFor(text)` for that task's text,
as the package README tells callers to send it. So a task with no missing
key does not get the sentence "Empty cells mean absent."

## Scoring

The bench drops one enclosing code fence and reads the answer with
`JSON.parse`. The answer must be an array of objects. Records are compared
by position. Each field of each record is one cell, and each cell is
missing, `""`, `null` or a value. The report counts what every source
cell became in the answer, per arm.

A record is right when it has the same keys and the same values as the source: a missing key stays missing, "" stays "" and null stays null. Key order is not scored. This round has no win rule.

Cells are counted only for records the answer holds. A cut-off or
unreadable answer counts no cells and scores no records right.

## Model

The model is `gpt-6.2-sol` only. Each call has an output cap of `8192`
tokens.
