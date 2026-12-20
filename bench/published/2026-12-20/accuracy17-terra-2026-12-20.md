# Accuracy benchmark: accuracy17-terra-2026-12-20

Status: complete. Mode: codex. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the ChatGPT subscription through Codex CLI 0.177.1 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Codex harness context is excluded.
Output tokens come from Codex turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Turns with tool activity or unknown events are rejected.
Failed calls: 8. Unresolved reservations: 0.
gpt-6.1-terra has a configured marginal cost of $0 for this run. [API pricing](https://developers.openai.com/api/docs/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gpt-6.1-terra).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.1-terra | json-compact | ALL | 235 | 244 | 96.31% | 93.14% to 98.05% | 1160425 | 12943 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | tabular | 38 | 41 | 92.68% | 80.57% to 97.48% | 166082 | 2463 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | ALL | 231 | 244 | 94.67% | 91.10% to 96.86% | 1698348 | 17018 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | tabular | 38 | 41 | 92.68% | 80.57% to 97.48% | 264769 | 2873 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | ALL | 230 | 244 | 94.26% | 90.60% to 96.55% | 1022824 | 14291 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | tabular | 35 | 41 | 85.37% | 71.56% to 93.12% | 109625 | 3356 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | ALL | 225 | 244 | 92.21% | 88.16% to 94.96% | 623850 | 17027 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | tabular | 37 | 41 | 90.24% | 77.45% to 96.14% | 85312 | 3262 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 291756 | 1381 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 457150 | 2096 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 310001 | 1965 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 166624 | 2352 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | analytics | 27 | 30 | 90.00% | 74.38% to 96.54% | 73991 | 2675 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | analytics | 27 | 30 | 90.00% | 74.38% to 96.54% | 113801 | 2760 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | analytics | 28 | 30 | 93.33% | 78.68% to 98.15% | 51281 | 3050 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | analytics | 27 | 30 | 90.00% | 74.38% to 96.54% | 37151 | 2691 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | github | 33 | 33 | 100.00% | 89.57% to 100.00% | 388159 | 4198 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | github | 30 | 33 | 90.91% | 76.43% to 96.86% | 510259 | 7051 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | github | 28 | 33 | 84.85% | 69.08% to 93.35% | 301237 | 4092 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | github | 26 | 33 | 78.79% | 62.25% to 89.32% | 199069 | 4779 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 148063 | 1793 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 207043 | 1848 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 1438 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | event-logs | 25 | 30 | 83.33% | 66.44% to 92.66% | 75403 | 3528 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19431 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19025 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 100 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 107 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 20 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 30 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 20 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 18 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 5 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.1-terra | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 561 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | terset | field-retrieval | 91 | 92 | 98.91% | 94.10% to 99.81% | 225400 | 560 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-compact | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 328660 | 8179 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-pretty | aggregation | 57 | 63 | 90.48% | 80.74% to 95.56% | 471417 | 10798 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | toon | aggregation | 55 | 63 | 87.30% | 76.89% to 93.42% | 294061 | 9238 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | terset | aggregation | 53 | 63 | 84.13% | 73.19% to 91.14% | 176668 | 11664 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-compact | filtering | 43 | 48 | 89.58% | 77.83% to 95.47% | 235747 | 3839 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-pretty | filtering | 44 | 48 | 91.67% | 80.45% to 96.71% | 349334 | 5133 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | toon | filtering | 42 | 48 | 87.50% | 75.30% to 94.14% | 209518 | 4171 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | terset | filtering | 41 | 48 | 85.42% | 72.83% to 92.75% | 125943 | 4451 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-compact | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 174827 | 296 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-pretty | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 257493 | 501 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | toon | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 148142 | 296 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | terset | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 93079 | 302 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-compact | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 4501 | 68 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | json-pretty | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 6921 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 25 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gpt-6.1-terra | terset | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 2760 | 50 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
