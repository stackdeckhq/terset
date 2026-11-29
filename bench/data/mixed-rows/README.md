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
| `bench/src/mixed-rows/generate.ts` | 10771 | c59690a4ef77b2734b059c1fde2deea6dc844e8cb7a23c02ebdad53a72ad254c |
| `datasets.json` | 45575 | 8dbf8b1687841da36f16828bdcb567af4d3ec87f416c4eb29795836d0e70bc65 |
| `questions.json` | 104984 | f250a9407a73a13958cb6ca1f2fea0c36dde08ed9ff7be0be0dfb8fcf15ec38c |

Regenerate both JSON files from the repository root.

```sh
pnpm --dir bench mixed-rows:freeze
```
