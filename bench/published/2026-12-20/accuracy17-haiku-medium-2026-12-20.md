# Accuracy benchmark: accuracy17-haiku-medium-2026-12-20

Status: complete. Mode: claude. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Claude subscription through Claude Code CLI 2.1.352 with medium reasoning effort.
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
| claude-haiku-5-5 | json-compact | ALL | 217 | 244 | 88.93% | 84.38% to 92.28% | 1160425 | 101172 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | tabular | 35 | 41 | 85.37% | 71.56% to 93.12% | 166082 | 13870 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | ALL | 208 | 244 | 85.25% | 80.25% to 89.15% | 1698348 | 96343 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | tabular | 36 | 41 | 87.80% | 74.46% to 94.68% | 264769 | 13779 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | ALL | 199 | 244 | 81.56% | 76.22% to 85.92% | 1022824 | 92028 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | tabular | 36 | 41 | 87.80% | 74.46% to 94.68% | 109625 | 14870 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | ALL | 221 | 244 | 90.57% | 86.25% to 93.64% | 623850 | 152312 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | tabular | 40 | 41 | 97.56% | 87.40% to 99.57% | 85312 | 37496 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested | 39 | 41 | 95.12% | 83.86% to 98.65% | 291756 | 12244 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested | 35 | 41 | 85.37% | 71.56% to 93.12% | 457150 | 11869 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested | 37 | 41 | 90.24% | 77.45% to 96.14% | 310001 | 11420 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested | 38 | 41 | 92.68% | 80.57% to 97.48% | 166624 | 25343 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | analytics | 27 | 30 | 90.00% | 74.38% to 96.54% | 73991 | 15545 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | analytics | 26 | 30 | 86.67% | 70.32% to 94.69% | 113801 | 16832 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | analytics | 28 | 30 | 93.33% | 78.68% to 98.15% | 51281 | 15106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 37151 | 22555 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | github | 28 | 33 | 84.85% | 69.08% to 93.35% | 388159 | 28841 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | github | 25 | 33 | 75.76% | 58.98% to 87.17% | 510259 | 29719 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | github | 18 | 33 | 54.55% | 37.99% to 70.16% | 301237 | 26718 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | github | 29 | 33 | 87.88% | 72.67% to 95.18% | 199069 | 36108 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 148063 | 28308 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 207043 | 22421 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 178663 | 20482 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 75403 | 21516 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested-config | 27 | 29 | 93.10% | 78.04% to 98.09% | 19431 | 476 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested-config | 26 | 29 | 89.66% | 73.61% to 96.42% | 29784 | 427 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested-config | 24 | 29 | 82.76% | 65.45% to 92.40% | 22389 | 555 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested-config | 27 | 29 | 93.10% | 78.04% to 98.09% | 19025 | 1158 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | keyed | 13 | 17 | 76.47% | 52.74% to 90.44% | 23554 | 698 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | keyed | 15 | 17 | 88.24% | 65.66% to 96.71% | 33907 | 718 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | keyed | 14 | 17 | 82.35% | 58.97% to 93.81% | 17910 | 785 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | keyed | 15 | 17 | 88.24% | 65.66% to 96.71% | 12878 | 2214 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | nested-group | 16 | 18 | 88.89% | 67.20% to 96.90% | 44888 | 1170 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | nested-group | 14 | 18 | 77.78% | 54.79% to 91.00% | 74714 | 483 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | nested-group | 10 | 18 | 55.56% | 33.72% to 75.44% | 28274 | 1471 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | nested-group | 11 | 18 | 61.11% | 38.62% to 79.69% | 25628 | 1844 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 150 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 863 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 41 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 420 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 52 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 573 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 79 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 183 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 869 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 870 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 1345 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 195 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 1353 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-haiku-5-5 | json-compact | field-retrieval | 78 | 92 | 84.78% | 76.06% to 90.71% | 416690 | 2423 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | field-retrieval | 72 | 92 | 78.26% | 68.79% to 85.46% | 613183 | 1447 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | field-retrieval | 70 | 92 | 76.09% | 66.44% to 83.64% | 367659 | 2359 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | field-retrieval | 83 | 92 | 90.22% | 82.44% to 94.77% | 225400 | 16715 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 328660 | 58182 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | aggregation | 58 | 63 | 92.06% | 82.73% to 96.56% | 471417 | 55270 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | aggregation | 54 | 63 | 85.71% | 75.03% to 92.30% | 294061 | 49632 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | aggregation | 58 | 63 | 92.06% | 82.73% to 96.56% | 176668 | 66186 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 235747 | 35629 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 349334 | 35124 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | filtering | 45 | 48 | 93.75% | 83.16% to 97.85% | 209518 | 36491 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 125943 | 59064 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | structure-awareness | 28 | 36 | 77.78% | 61.92% to 88.28% | 174827 | 4918 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structure-awareness | 29 | 36 | 80.56% | 64.97% to 90.25% | 257493 | 4407 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | structure-awareness | 25 | 36 | 69.44% | 53.14% to 82.00% | 148142 | 2925 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | structure-awareness | 28 | 36 | 77.78% | 61.92% to 88.28% | 93079 | 6269 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-compact | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 4501 | 20 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | json-pretty | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 6921 | 95 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 621 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-haiku-5-5 | terset | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 2760 | 4078 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
