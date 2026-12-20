# Accuracy benchmark: accuracy17-opus-2026-12-20

Status: complete. Mode: claude. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected using the Claude subscription through Claude Code CLI 2.1.352 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Claude Code harness context is excluded.
Output tokens come from Claude Code turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Tools are disabled.
Failed calls: 2. Unresolved reservations: 0.
claude-opus-5-5 has a configured marginal cost of $0 for this run. [API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
USD totals use the configured rates for completed calls. Zero rates exclude subscription fees and do not imply free API access.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 236 | 244 | 96.72% | 93.66% to 98.33% | 1160425 | 33534 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 5653 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | ALL | 239 | 244 | 97.95% | 95.29% to 99.12% | 1698348 | 33165 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264769 | 5623 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | ALL | 237 | 244 | 97.13% | 94.20% to 98.60% | 1022824 | 29259 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | tabular | 40 | 41 | 97.56% | 87.40% to 99.57% | 109625 | 5120 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | ALL | 217 | 244 | 88.93% | 84.38% to 92.28% | 623850 | 32290 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | tabular | 40 | 41 | 97.56% | 87.40% to 99.57% | 85312 | 7883 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 291756 | 3859 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 457150 | 3709 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 310001 | 3442 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested | 36 | 41 | 87.80% | 74.46% to 94.68% | 166624 | 4851 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 73991 | 5329 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | analytics | 28 | 30 | 93.33% | 78.68% to 98.15% | 113801 | 5662 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 51281 | 5383 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | analytics | 26 | 30 | 86.67% | 70.32% to 94.69% | 37151 | 5512 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 388159 | 13392 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 510259 | 12939 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | github | 29 | 33 | 87.88% | 72.67% to 95.18% | 301237 | 11443 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | github | 28 | 33 | 84.85% | 69.08% to 93.35% | 199069 | 8904 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 148063 | 4625 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 207043 | 4634 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178663 | 3512 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | event-logs | 21 | 30 | 70.00% | 52.12% to 83.34% | 75403 | 4593 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 19431 | 116 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 19025 | 106 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 81 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 445 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 391 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 91 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 45 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 41 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 503 | 18 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 617 | 24 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-width-mismatch | 0 | 1 | 0.00% | 0.00% to 79.35% | 902 | 18 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-width-mismatch | 0 | 1 | 0.00% | 0.00% to 79.35% | 691 | 24 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 94 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 4 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 92 | $0.000000 | $0.000000 | $0.000000 | $0.000000 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 564 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 562 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 482 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | field-retrieval | 86 | 92 | 93.48% | 86.49% to 96.98% | 225400 | 955 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | aggregation | 60 | 63 | 95.24% | 86.91% to 98.37% | 328660 | 20291 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 471417 | 19909 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 294061 | 17509 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | aggregation | 57 | 63 | 90.48% | 80.74% to 95.56% | 176668 | 19328 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 235747 | 10672 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | filtering | 48 | 48 | 100.00% | 92.59% to 100.00% | 349334 | 10860 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | filtering | 45 | 48 | 93.75% | 83.16% to 97.85% | 209518 | 10063 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | filtering | 38 | 48 | 79.17% | 65.74% to 88.27% | 125943 | 11255 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | structure-awareness | 34 | 36 | 94.44% | 81.86% to 98.46% | 174827 | 1973 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 257493 | 1814 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 148142 | 1124 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | structure-awareness | 33 | 36 | 91.67% | 78.17% to 97.13% | 93079 | 483 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-compact | structural-validation | 2 | 5 | 40.00% | 11.76% to 76.93% | 4501 | 34 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 6921 | 20 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | toon | structural-validation | 4 | 5 | 80.00% | 37.55% to 96.38% | 3444 | 81 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
| claude-opus-5-5 | terset | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 2760 | 269 | $0.000000 | $0.000000 | $0.000000 | 0 | $0.000000 |
