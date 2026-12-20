# Accuracy benchmark: accuracy17-helium-2026-12-20

Status: complete. Mode: agy. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Antigravity subscription through Antigravity CLI 1.6.0 with low reasoning effort.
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
| gemini-helium | json-compact | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1160425 | 151214 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 23453 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1698348 | 152957 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264769 | 24102 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | ALL | 243 | 244 | 99.59% | 97.72% to 99.93% | 1022824 | 145162 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 109625 | 22695 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | ALL | 242 | 244 | 99.18% | 97.06% to 99.77% | 623850 | 143113 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 85312 | 27685 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 291756 | 20537 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 457150 | 19872 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 310001 | 20098 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 166624 | 24976 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 73991 | 29677 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 113801 | 29418 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51281 | 29883 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 37151 | 23321 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 388159 | 37005 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 510259 | 36410 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 301237 | 33970 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 199069 | 33821 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 148063 | 32460 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 207043 | 35351 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 29553 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 75403 | 23994 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19431 | 3121 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 2808 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 3254 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19025 | 3321 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 1620 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 1711 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 1786 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 2078 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 2185 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 2524 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 2307 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 1981 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 137 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 165 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 778 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 706 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 428 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 150 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 80 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 167 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 115 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 140 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 136 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 267 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 168 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 155 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 435 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 461 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 308 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 151 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 187 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| gemini-helium | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 335 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gemini-helium | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 11947 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 13512 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 13463 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | terset | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 225400 | 15867 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-compact | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 328660 | 74920 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-pretty | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 471417 | 74584 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | toon | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 294061 | 73050 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | terset | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 176668 | 69328 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-compact | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 235747 | 56801 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-pretty | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 349334 | 56068 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | toon | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 209518 | 53022 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | terset | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 125943 | 51349 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-compact | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 174827 | 6390 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-pretty | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 257493 | 8032 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | toon | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 148142 | 4011 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | terset | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 93079 | 4633 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-compact | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 4501 | 1156 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | json-pretty | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 6921 | 761 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 1616 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| gemini-helium | terset | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 2760 | 1936 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
