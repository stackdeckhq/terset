# Accuracy benchmark: accuracy17-sonnet-medium-2026-12-20

Status: complete. Mode: claude. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Claude subscription through Claude Code CLI 2.1.352 with medium reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Claude Code harness context is excluded.
Output tokens come from Claude Code turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Tools are disabled.
Failed calls: 2. Unresolved reservations: 0.
claude-sonnet-5-5 has a configured marginal cost of $0 for this run. [API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-sonnet-5-5).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-sonnet-5-5 | json-compact | ALL | 237 | 244 | 97.13% | 94.20% to 98.60% | 1160425 | 50526 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 8316 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | ALL | 235 | 244 | 96.31% | 93.14% to 98.05% | 1698348 | 49363 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264769 | 8265 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | ALL | 238 | 244 | 97.54% | 94.74% to 98.87% | 1022824 | 44953 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 109625 | 8425 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | ALL | 233 | 244 | 95.49% | 92.11% to 97.46% | 623850 | 53080 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 85312 | 11639 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 291756 | 5470 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested | 38 | 41 | 92.68% | 80.57% to 97.48% | 457150 | 5576 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested | 37 | 41 | 90.24% | 77.45% to 96.14% | 310001 | 5060 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested | 36 | 41 | 87.80% | 74.46% to 94.68% | 166624 | 7307 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 73991 | 8591 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 113801 | 8558 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51281 | 8109 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 37151 | 8146 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | github | 30 | 33 | 90.91% | 76.43% to 96.86% | 388159 | 17513 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 510259 | 17462 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 301237 | 14978 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 199069 | 15624 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 148063 | 9579 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 207043 | 8400 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 7965 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 75403 | 8542 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19431 | 133 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 19025 | 116 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 159 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 661 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 661 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 70 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 170 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 118 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 219 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 310 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 166 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 1345 | 238 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 531 | 639 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-sonnet-5-5 | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 633 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | field-retrieval | 90 | 92 | 97.83% | 92.42% to 99.40% | 613183 | 619 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 572 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | field-retrieval | 84 | 92 | 91.30% | 83.77% to 95.53% | 225400 | 4095 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 328660 | 30364 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | aggregation | 60 | 63 | 95.24% | 86.91% to 98.37% | 471417 | 29706 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | aggregation | 58 | 63 | 92.06% | 82.73% to 96.56% | 294061 | 27322 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 176668 | 27496 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 235747 | 16360 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 349334 | 16381 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 209518 | 16616 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 125943 | 18891 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structure-awareness | 34 | 36 | 94.44% | 81.86% to 98.46% | 174827 | 2987 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 257493 | 2403 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 148142 | 357 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 93079 | 1142 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 4501 | 182 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 6921 | 254 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 86 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 2760 | 1456 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
