# Accuracy benchmark: accuracy17-opus-medium-2026-12-20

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
claude-opus-5-5 has a configured marginal cost of $0 for this run. [API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 237 | 244 | 97.13% | 94.20% to 98.60% | 1160425 | 43166 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 6987 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1698348 | 43837 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264769 | 7336 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | ALL | 242 | 244 | 99.18% | 97.06% to 99.77% | 1022824 | 38378 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 109625 | 6306 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | ALL | 236 | 244 | 96.72% | 93.66% to 98.33% | 623850 | 43546 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 85312 | 10916 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 291756 | 4988 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 457150 | 5253 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 310001 | 4276 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 166624 | 7062 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 73991 | 7002 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 113801 | 7512 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51281 | 6814 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | analytics | 28 | 30 | 93.33% | 78.68% to 98.15% | 37151 | 7091 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 388159 | 16098 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 510259 | 16037 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 301237 | 14783 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 199069 | 12034 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 148063 | 7267 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 207043 | 6792 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 5783 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | event-logs | 28 | 30 | 93.33% | 78.68% to 98.15% | 75403 | 5440 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 19431 | 153 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 149 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19025 | 156 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 124 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | keyed | 15 | 17 | 88.24% | 65.66% to 96.71% | 12878 | 168 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 448 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 491 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 135 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 37 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 56 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 62 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 42 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 46 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 503 | 22 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 42 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 47 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 194 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-width-mismatch | 0 | 1 | 0.00% | 0.00% to 79.35% | 902 | 18 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-width-mismatch | 0 | 1 | 0.00% | 0.00% to 79.35% | 1386 | 18 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 27 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 147 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 36 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 38 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 119 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 573 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 605 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 543 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | field-retrieval | 89 | 92 | 96.74% | 90.85% to 98.88% | 225400 | 1779 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | aggregation | 60 | 63 | 95.24% | 86.91% to 98.37% | 328660 | 25770 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 471417 | 26246 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 294061 | 23168 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 176668 | 23505 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 235747 | 14573 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 349334 | 14683 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 209518 | 13354 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 125943 | 16696 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 174827 | 2108 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 257493 | 2117 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 148142 | 1218 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | structure-awareness | 34 | 36 | 94.44% | 81.86% to 98.46% | 93079 | 1022 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 4501 | 142 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 6921 | 186 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 95 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 2760 | 544 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
