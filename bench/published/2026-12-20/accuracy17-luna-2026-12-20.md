# Accuracy benchmark: accuracy17-luna-2026-12-20

Status: complete. Mode: codex. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the ChatGPT subscription through Codex CLI 0.177.1 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Codex harness context is excluded.
Output tokens come from Codex turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Turns with tool activity or unknown events are rejected.
Failed calls: 4. Unresolved reservations: 2.
gpt-6-luna has a configured marginal cost of $0 for this run. [API pricing](https://developers.openai.com/api/docs/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gpt-6-luna).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6-luna | json-compact | ALL | 162 | 244 | 66.39% | 60.25% to 72.03% | 1160425 | 1469 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | tabular | 24 | 41 | 58.54% | 43.37% to 72.24% | 166082 | 234 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | ALL | 164 | 244 | 67.21% | 61.10% to 72.80% | 1698348 | 1473 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | tabular | 22 | 41 | 53.66% | 38.75% to 67.94% | 264769 | 234 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | ALL | 163 | 244 | 66.80% | 60.67% to 72.41% | 1022824 | 1477 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | tabular | 20 | 41 | 48.78% | 34.25% to 63.52% | 109625 | 234 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | ALL | 148 | 244 | 60.66% | 54.41% to 66.57% | 623850 | 1567 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | tabular | 21 | 41 | 51.22% | 36.48% to 65.75% | 85312 | 234 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | nested | 30 | 41 | 73.17% | 58.07% to 84.31% | 291756 | 275 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | nested | 28 | 41 | 68.29% | 53.02% to 80.44% | 457150 | 275 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | nested | 28 | 41 | 68.29% | 53.02% to 80.44% | 310001 | 275 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | nested | 23 | 41 | 56.10% | 41.04% to 70.11% | 166624 | 270 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | analytics | 16 | 30 | 53.33% | 36.14% to 69.77% | 73991 | 192 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | analytics | 15 | 30 | 50.00% | 33.15% to 66.85% | 113801 | 190 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | analytics | 15 | 30 | 50.00% | 33.15% to 66.85% | 51281 | 190 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | analytics | 15 | 30 | 50.00% | 33.15% to 66.85% | 37151 | 190 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | github | 15 | 33 | 45.45% | 29.84% to 62.01% | 388159 | 203 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | github | 19 | 33 | 57.58% | 40.81% to 72.76% | 510259 | 205 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | github | 17 | 33 | 51.52% | 35.22% to 67.50% | 301237 | 207 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | github | 18 | 33 | 54.55% | 37.99% to 70.16% | 199069 | 207 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | event-logs | 14 | 30 | 46.67% | 30.23% to 63.86% | 148063 | 168 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | event-logs | 13 | 30 | 43.33% | 27.38% to 60.80% | 207043 | 179 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | event-logs | 15 | 30 | 50.00% | 33.15% to 66.85% | 178663 | 181 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | event-logs | 5 | 30 | 16.67% | 7.34% to 33.56% | 75403 | 174 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | nested-config | 27 | 29 | 93.10% | 78.04% to 98.09% | 19431 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 29784 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 19025 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | keyed | 16 | 17 | 94.12% | 73.02% to 98.95% | 23554 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | keyed | 16 | 17 | 94.12% | 73.02% to 98.95% | 12878 | 202 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | nested-group | 16 | 18 | 88.89% | 67.20% to 96.90% | 44888 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | structural-validation-control | 0 | 1 | 0.00% | 0.00% to 79.35% | 694 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | structural-validation-control | 0 | 1 | 0.00% | 0.00% to 79.35% | 556 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 1028 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 1587 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6-luna | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6-luna | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | terset | field-retrieval | 79 | 92 | 85.87% | 77.31% to 91.55% | 225400 | 553 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-compact | aggregation | 23 | 63 | 36.51% | 25.72% to 48.85% | 328660 | 342 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-pretty | aggregation | 27 | 63 | 42.86% | 31.40% to 55.14% | 471417 | 345 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | toon | aggregation | 25 | 63 | 39.68% | 28.53% to 52.02% | 294061 | 348 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | terset | aggregation | 26 | 63 | 41.27% | 29.96% to 53.58% | 176668 | 345 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-compact | filtering | 13 | 48 | 27.08% | 16.57% to 41.00% | 235747 | 240 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-pretty | filtering | 8 | 48 | 16.67% | 8.70% to 29.58% | 349334 | 240 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | toon | filtering | 7 | 48 | 14.58% | 7.25% to 27.17% | 209518 | 240 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | terset | filtering | 7 | 48 | 14.58% | 7.25% to 27.17% | 125943 | 240 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-compact | structure-awareness | 30 | 36 | 83.33% | 68.11% to 92.13% | 174827 | 301 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-pretty | structure-awareness | 33 | 36 | 91.67% | 78.17% to 97.13% | 257493 | 302 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | toon | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 148142 | 303 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | terset | structure-awareness | 32 | 36 | 88.89% | 74.69% to 95.59% | 93079 | 404 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-compact | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 4501 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | json-pretty | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 6921 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | toon | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 3444 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6-luna | terset | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 2760 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
