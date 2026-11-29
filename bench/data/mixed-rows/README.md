# Mixed rows freeze

The `deploy-log` dataset has 100 rows in log order. It contains 88 invented
deploy events, eight shift changes, and four notes. Deploy events have nested
service and approver fields. A shift change is a row with `shift_id`. Questions
number shift changes in log order and refer to notes by their text.

The generator uses Mulberry32 with seed `20261128` and records reference date
`2026-11-28T00:00:00.000Z`. It computes the answers from the log. Counts are
positive. Ordered lists have one to ten event IDs in log order and are scored
without regard to case. In 36 ordered answers, the list includes the first
deploy event after the opening shift change named in the question.

| Question template | Counts | Lists |
| --- | ---: | ---: |
| After a shift change | 14 | 16 |
| Before a shift change | 12 | 12 |
| Between shift changes | 14 | 12 |
| First deploy after a shift change | 0 | 8 |
| Last deploy before a shift change | 0 | 8 |
| After a note | 8 | 8 |
| Before a note | 8 | 8 |
| Between notes | 8 | 8 |
| One field | 16 | 0 |
| Two fields | 12 | 12 |
| Three fields | 8 | 8 |

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/mixed-rows/generate.ts` | 11115 | 383558dc9249660d6a651e40b2563eb2e16c104497d1150c325debfa0270295a |
| `datasets.json` | 45325 | f840372df146fd09e6af3446594ea48cd3f49fa46a754246efcf53799e572265 |
| `questions.json` | 127647 | a099a49d1b88034b925bb71e013b246efd3130b8813405b0e72a536abdb2ff00 |

Regenerate both JSON files from the repository root.

```sh
pnpm --dir bench mixed-rows:freeze
```
