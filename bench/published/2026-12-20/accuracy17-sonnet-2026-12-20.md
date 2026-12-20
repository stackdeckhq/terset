# Accuracy benchmark: accuracy17-sonnet-2026-12-20

Status: complete. Mode: claude. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Claude subscription through Claude Code CLI 2.1.352 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Claude Code harness context is excluded.
Output tokens come from Claude Code turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Tools are disabled.
Failed calls: 3. Unresolved reservations: 0.
claude-sonnet-5-5 has a configured marginal cost of $0 for this run. [API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-sonnet-5-5).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-sonnet-5-5 | json-compact | ALL | 234 | 244 | 95.90% | 92.62% to 97.76% | 1160425 | 47849 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 8080 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | ALL | 234 | 244 | 95.90% | 92.62% to 97.76% | 1698348 | 47414 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264769 | 7901 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | ALL | 233 | 244 | 95.49% | 92.11% to 97.46% | 1022824 | 43252 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 109625 | 7985 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | ALL | 227 | 244 | 93.03% | 89.13% to 95.60% | 623850 | 52303 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 85312 | 12541 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested | 38 | 41 | 92.68% | 80.57% to 97.48% | 291756 | 5358 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested | 38 | 41 | 92.68% | 80.57% to 97.48% | 457150 | 5034 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested | 34 | 41 | 82.93% | 68.74% to 91.47% | 310001 | 5131 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested | 32 | 41 | 78.05% | 63.29% to 88.00% | 166624 | 6831 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 73991 | 8078 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 113801 | 8448 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51281 | 7715 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 37151 | 7630 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | github | 30 | 33 | 90.91% | 76.43% to 96.86% | 388159 | 16612 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | github | 30 | 33 | 90.91% | 76.43% to 96.86% | 510259 | 16883 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | github | 29 | 33 | 87.88% | 72.67% to 95.18% | 301237 | 14446 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | github | 29 | 33 | 87.88% | 72.67% to 95.18% | 199069 | 14793 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 148063 | 8697 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 207043 | 8177 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 7677 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | event-logs | 27 | 30 | 90.00% | 74.38% to 96.54% | 75403 | 8987 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19431 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19025 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 205 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 661 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 664 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 148 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 219 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 347 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 870 | 160 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 104 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation-missing-fields | 0 | 1 | 0.00% | 0.00% to 79.35% | 531 | 401 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-sonnet-5-5 | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 619 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | field-retrieval | 91 | 92 | 98.91% | 94.10% to 99.81% | 613183 | 531 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | field-retrieval | 90 | 92 | 97.83% | 92.42% to 99.40% | 367659 | 581 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | field-retrieval | 80 | 92 | 86.96% | 78.57% to 92.38% | 225400 | 3805 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | aggregation | 59 | 63 | 93.65% | 84.78% to 97.50% | 328660 | 28588 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | aggregation | 60 | 63 | 95.24% | 86.91% to 98.37% | 471417 | 28785 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | aggregation | 58 | 63 | 92.06% | 82.73% to 96.56% | 294061 | 25701 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 176668 | 26992 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | filtering | 46 | 48 | 95.83% | 86.02% to 98.85% | 235747 | 16034 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | filtering | 45 | 48 | 93.75% | 83.16% to 97.85% | 349334 | 15632 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | filtering | 45 | 48 | 93.75% | 83.16% to 97.85% | 209518 | 16593 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 125943 | 19480 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 174827 | 2432 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 257493 | 2346 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 148142 | 357 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | structure-awareness | 34 | 36 | 94.44% | 81.86% to 98.46% | 93079 | 907 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-compact | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 4501 | 176 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | json-pretty | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 6921 | 120 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 20 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-sonnet-5-5 | terset | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 2760 | 1119 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
