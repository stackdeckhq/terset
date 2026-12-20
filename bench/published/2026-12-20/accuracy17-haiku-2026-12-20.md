# Accuracy benchmark: accuracy17-haiku-2026-12-20

Status: complete. Mode: claude. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Claude subscription through Claude Code CLI 2.1.352 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Claude Code harness context is excluded.
Output tokens come from Claude Code turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Tools are disabled.
Failed calls: 0. Unresolved reservations: 0.
claude-haiku-5-5 has a configured marginal cost of $0 for this run. [API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-haiku-5-5).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-haiku-5-5 | json-compact | ALL | 201 | 244 | 82.38% | 77.11% to 86.65% | 1160425 | 86839 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | tabular | 35 | 41 | 85.37% | 71.56% to 93.12% | 166082 | 13992 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | ALL | 189 | 244 | 77.46% | 71.81% to 82.25% | 1698348 | 79605 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | tabular | 31 | 41 | 75.61% | 60.66% to 86.17% | 264769 | 12942 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | ALL | 170 | 244 | 69.67% | 63.64% to 75.10% | 1022824 | 78342 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | tabular | 30 | 41 | 73.17% | 58.07% to 84.31% | 109625 | 12328 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | ALL | 202 | 244 | 82.79% | 77.55% to 87.01% | 623850 | 126030 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | tabular | 36 | 41 | 87.80% | 74.46% to 94.68% | 85312 | 28389 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested | 34 | 41 | 82.93% | 68.74% to 91.47% | 291756 | 9790 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested | 34 | 41 | 82.93% | 68.74% to 91.47% | 457150 | 10973 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested | 30 | 41 | 73.17% | 58.07% to 84.31% | 310001 | 10560 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested | 28 | 41 | 68.29% | 53.02% to 80.44% | 166624 | 18896 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | analytics | 27 | 30 | 90.00% | 74.38% to 96.54% | 73991 | 14959 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | analytics | 24 | 30 | 80.00% | 62.69% to 90.49% | 113801 | 13805 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | analytics | 20 | 30 | 66.67% | 48.78% to 80.77% | 51281 | 14426 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 37151 | 20629 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | github | 26 | 33 | 78.79% | 62.25% to 89.32% | 388159 | 26258 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | github | 25 | 33 | 75.76% | 58.98% to 87.17% | 510259 | 22151 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | github | 17 | 33 | 51.52% | 35.22% to 67.50% | 301237 | 23000 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | github | 26 | 33 | 78.79% | 62.25% to 89.32% | 199069 | 30382 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 148063 | 19704 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 207043 | 17501 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | event-logs | 25 | 30 | 83.33% | 66.44% to 92.66% | 178663 | 16442 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 75403 | 20486 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested-config | 23 | 29 | 79.31% | 61.61% to 90.15% | 19431 | 366 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested-config | 24 | 29 | 82.76% | 65.45% to 92.40% | 29784 | 390 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested-config | 23 | 29 | 79.31% | 61.61% to 90.15% | 22389 | 488 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested-config | 26 | 29 | 89.66% | 73.61% to 96.42% | 19025 | 619 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | keyed | 14 | 17 | 82.35% | 58.97% to 93.81% | 23554 | 679 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | keyed | 12 | 17 | 70.59% | 46.87% to 86.72% | 33907 | 756 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | keyed | 13 | 17 | 76.47% | 52.74% to 90.44% | 17910 | 543 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | keyed | 12 | 17 | 70.59% | 46.87% to 86.72% | 12878 | 1724 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested-group | 12 | 18 | 66.67% | 43.75% to 83.72% | 44888 | 1026 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested-group | 10 | 18 | 55.56% | 33.72% to 75.44% | 74714 | 1033 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested-group | 9 | 18 | 50.00% | 29.03% to 70.97% | 28274 | 535 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested-group | 12 | 18 | 66.67% | 43.75% to 83.72% | 25628 | 1893 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 527 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 624 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 408 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 770 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 356 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 49 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 38 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 562 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 1345 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 1159 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-haiku-5-5 | json-compact | field-retrieval | 71 | 92 | 77.17% | 67.61% to 84.56% | 416690 | 1554 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | field-retrieval | 63 | 92 | 68.48% | 58.41% to 77.07% | 613183 | 1448 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | field-retrieval | 53 | 92 | 57.61% | 47.41% to 67.20% | 367659 | 1688 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | field-retrieval | 74 | 92 | 80.43% | 71.18% to 87.25% | 225400 | 13740 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | aggregation | 57 | 63 | 90.48% | 80.74% to 95.56% | 328660 | 47998 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | aggregation | 56 | 63 | 88.89% | 78.80% to 94.51% | 471417 | 45726 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | aggregation | 49 | 63 | 77.78% | 66.09% to 86.27% | 294061 | 43348 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | aggregation | 56 | 63 | 88.89% | 78.80% to 94.51% | 176668 | 53774 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | filtering | 46 | 48 | 95.83% | 86.02% to 98.85% | 235747 | 32858 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | filtering | 44 | 48 | 91.67% | 80.45% to 96.71% | 349334 | 30054 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | filtering | 41 | 48 | 85.42% | 72.83% to 92.75% | 209518 | 32121 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | filtering | 42 | 48 | 87.50% | 75.30% to 94.14% | 125943 | 49672 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | structure-awareness | 24 | 36 | 66.67% | 50.33% to 79.79% | 174827 | 4364 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structure-awareness | 24 | 36 | 66.67% | 50.33% to 79.79% | 257493 | 2323 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | structure-awareness | 24 | 36 | 66.67% | 50.33% to 79.79% | 148142 | 1165 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | structure-awareness | 25 | 36 | 69.44% | 53.14% to 82.00% | 93079 | 5832 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 4501 | 65 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 6921 | 54 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 3444 | 20 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 2760 | 3012 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
