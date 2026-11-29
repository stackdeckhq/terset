# Budgets freeze

Each dataset is one invented production budget. Categories contain accounts,
and accounts contain lines. Line codes and account numbers are unique within
a budget. Line descriptions can repeat across accounts. The order of line
codes in the document is shuffled within each account.

| Dataset | Categories | Accounts | Lines | Shape |
| --- | ---: | ---: | ---: | --- |
| `budget-uniform-80` | 3 | 9 | 80 | Uniform lines |
| `budget-uniform-300` | 4 | 12 | 300 | Uniform lines with a cost class |
| `budget-notes` | 3 | 9 | 100 | Notes on 30 lines |
| `budget-fringe` | 3 | 9 | 110 | Fringe object on 44 lines and notes on 22 |
| `budget-small-accounts` | 3 | 15 | 39 | Six one-line accounts and three empty accounts |
| `budget-payments` | 3 | 9 | 150 | A line list and a two-entry payment list in each account |

Amounts are whole currency units. A line total is quantity times rate plus
any fringe amount. Fringe rates are whole percentages. Lines add up to account
subtotals, accounts to category totals, and categories to the grand total.
The payment lists show the account's subtotal split into two parts.

The generator uses Mulberry32 with seed `20261129` and records reference date
`2026-11-29T00:00:00.000Z`. It computes all answers from the generated budgets.
Filtered lists have one to ten codes in document order. Each account used
for a largest-total question has a single largest line.

| Question kind | Uniform 80 | Uniform 300 | Notes | Fringe | Small accounts | Payments | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Line field | 7 | 7 | 5 | 5 | 7 | 7 | 38 |
| Account field | 4 | 4 | 4 | 4 | 4 | 4 | 24 |
| Category total | 3 | 3 | 3 | 3 | 3 | 3 | 18 |
| Line count | 4 | 4 | 4 | 4 | 4 | 4 | 24 |
| Sum of line quantities | 3 | 3 | 3 | 3 | 3 | 3 | 18 |
| Filtered line codes | 3 | 3 | 3 | 3 | 3 | 3 | 18 |
| Line with largest total | 2 | 2 | 2 | 2 | 2 | 2 | 12 |
| First line code | 2 | 2 | 2 | 2 | 2 | 2 | 12 |
| Last line code | 2 | 2 | 2 | 2 | 2 | 2 | 12 |
| Count lines with notes | 0 | 0 | 2 | 1 | 0 | 0 | 3 |
| Nested fringe field | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| Total | 30 | 30 | 30 | 30 | 30 | 30 | 180 |

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/budgets/generate.ts` | 13837 | b45c00662e17c16db928903a787689899666e55f76aa6537aaed238711597d24 |
| `datasets.json` | 237971 | 834f06372d609fb69c44980851fbc73d3439b435ff9b0ee22a9d500be63f6082 |
| `questions.json` | 42087 | b3aa659f0c53cc2ef4dea094c4cec334a315b8d826848ddbe7959699a2268050 |

Regenerate both JSON files from the repository root.

```sh
pnpm --dir bench budgets:freeze
```
