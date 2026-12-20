# Accuracy benchmark: accuracy17-helium-csv-md-2026-12-20

Status: complete. Mode: agy. Recorded 208/208 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Antigravity subscription through Antigravity CLI 1.6.1 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Antigravity harness context is excluded.
Output tokens come from Antigravity turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Turns with tool activity or unknown events are rejected.
Failed calls: 0. Unresolved reservations: 0.
gemini-helium has a configured marginal cost of $0 for this run. [API pricing](https://ai.google.dev/gemini-api/docs/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gemini-helium).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gemini-helium | csv | ALL | 101 | 104 | 97.12% | 91.86% to 99.01% | 437335 | 89084 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | csv | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 99211 | 22421 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | markdown-table | ALL | 103 | 104 | 99.04% | 94.75% to 99.83% | 502773 | 90033 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | markdown-table | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 121638 | 23062 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | csv | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 46061 | 27499 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | markdown-table | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 59141 | 29097 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | csv | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 292063 | 39164 | $0.000000 | $0.000000 | $0.000000 |  |
| gemini-helium | markdown-table | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 321994 | 37874 | $0.000000 | $0.000000 | $0.000000 |  |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gemini-helium | csv | field-retrieval | 32 | 32 | 100.00% | 89.28% to 100.00% | 140203 | 5059 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | markdown-table | field-retrieval | 32 | 32 | 100.00% | 89.28% to 100.00% | 160668 | 4699 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | csv | aggregation | 27 | 29 | 93.10% | 78.04% to 98.09% | 141085 | 44509 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | markdown-table | aggregation | 28 | 29 | 96.55% | 82.82% to 99.39% | 160491 | 45967 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | csv | filtering | 27 | 27 | 100.00% | 87.54% to 100.00% | 89617 | 37069 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | markdown-table | filtering | 27 | 27 | 100.00% | 87.54% to 100.00% | 105187 | 36031 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | csv | structure-awareness | 15 | 16 | 93.75% | 71.67% to 98.89% | 66430 | 2447 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
| gemini-helium | markdown-table | structure-awareness | 16 | 16 | 100.00% | 80.64% to 100.00% | 76427 | 3336 | $0.000000 | $0.000000 | $0.000000 | 0 |  |
