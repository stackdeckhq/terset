# Accuracy benchmark: accuracy17-sol-2026-12-09

Status: complete. Mode: codex. Recorded 976/976 calls.
Terset format: 1.7.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Answers were collected through a ChatGPT subscription using Codex CLI 0.174.0 with low reasoning effort.
Input tokens count the exact submitted text with o200k_base, including the format primer, question, and shared no-tools instruction. Codex harness context is excluded.
Output tokens come from Codex turn usage and include any reasoning tokens reported there. The CLI does not expose a per-call output cap, so the cap is used as a budget reservation.
Tool invocations in accepted turns: 0. Turns with tool activity or unknown events are rejected.
Failed calls: 2. Unresolved reservations: 0.
gpt-6.2-sol list prices are $2 per million input tokens and $10 per million output tokens as of 2026-12-09. [Pricing](https://developers.openai.com/api/docs/pricing)
USD totals are API-equivalent estimates for completed calls. The subscription collects the answers and the list prices provide a common cost basis.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gpt-6.2-sol).

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.2-sol | json-compact | ALL | 239 | 244 | 97.95% | 95.29% to 99.12% | 1160425 | 11790 | $2.320850 | $0.117900 | $2.438750 | $0.000000 |
| gpt-6.2-sol | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166082 | 2229 | $0.332164 | $0.022290 | $0.354454 | $0.000000 |
| gpt-6.2-sol | json-pretty | ALL | 238 | 244 | 97.54% | 94.74% to 98.87% | 1698348 | 13140 | $3.396696 | $0.131400 | $3.528096 | -$1.089346 |
| gpt-6.2-sol | json-pretty | tabular | 40 | 41 | 97.56% | 87.40% to 99.57% | 264769 | 1726 | $0.529538 | $0.017260 | $0.546798 | -$0.192344 |
| gpt-6.2-sol | toon | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1022824 | 10987 | $2.045648 | $0.109870 | $2.155518 | $0.283232 |
| gpt-6.2-sol | toon | tabular | 39 | 41 | 95.12% | 83.86% to 98.65% | 109625 | 1976 | $0.219250 | $0.019760 | $0.239010 | $0.115444 |
| gpt-6.2-sol | terset | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 623850 | 11965 | $1.247700 | $0.119650 | $1.367350 | $1.071400 |
| gpt-6.2-sol | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 85312 | 2681 | $0.170624 | $0.026810 | $0.197434 | $0.157020 |
| gpt-6.2-sol | json-compact | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 291756 | 1527 | $0.583512 | $0.015270 | $0.598782 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 457150 | 1618 | $0.914300 | $0.016180 | $0.930480 | -$0.331698 |
| gpt-6.2-sol | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 310001 | 1431 | $0.620002 | $0.014310 | $0.634312 | -$0.035530 |
| gpt-6.2-sol | terset | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 166624 | 1483 | $0.333248 | $0.014830 | $0.348078 | $0.250704 |
| gpt-6.2-sol | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 73991 | 1866 | $0.147982 | $0.018660 | $0.166642 | $0.000000 |
| gpt-6.2-sol | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 113801 | 2191 | $0.227602 | $0.021910 | $0.249512 | -$0.082870 |
| gpt-6.2-sol | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51281 | 2008 | $0.102562 | $0.020080 | $0.122642 | $0.044000 |
| gpt-6.2-sol | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 37151 | 2316 | $0.074302 | $0.023160 | $0.097462 | $0.069180 |
| gpt-6.2-sol | json-compact | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 388159 | 4416 | $0.776318 | $0.044160 | $0.820478 | $0.000000 |
| gpt-6.2-sol | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 510259 | 5807 | $1.020518 | $0.058070 | $1.078588 | -$0.258110 |
| gpt-6.2-sol | toon | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 301237 | 3956 | $0.602474 | $0.039560 | $0.642034 | $0.178444 |
| gpt-6.2-sol | terset | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 199069 | 3820 | $0.398138 | $0.038200 | $0.436338 | $0.384140 |
| gpt-6.2-sol | json-compact | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 148063 | 1362 | $0.296126 | $0.013620 | $0.309746 | $0.000000 |
| gpt-6.2-sol | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 207043 | 1408 | $0.414086 | $0.014080 | $0.428166 | -$0.118420 |
| gpt-6.2-sol | toon | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 178663 | 1226 | $0.357326 | $0.012260 | $0.369586 | -$0.059840 |
| gpt-6.2-sol | terset | event-logs | 28 | 30 | 93.33% | 78.68% to 98.15% | 75403 | 1275 | $0.150806 | $0.012750 | $0.163556 | $0.146190 |
| gpt-6.2-sol | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19431 | 158 | $0.038862 | $0.001580 | $0.040442 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29784 | 158 | $0.059568 | $0.001580 | $0.061148 | -$0.020706 |
| gpt-6.2-sol | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22389 | 158 | $0.044778 | $0.001580 | $0.046358 | -$0.005916 |
| gpt-6.2-sol | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19025 | 158 | $0.038050 | $0.001580 | $0.039630 | $0.000812 |
| gpt-6.2-sol | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23554 | 100 | $0.047108 | $0.001000 | $0.048108 | $0.000000 |
| gpt-6.2-sol | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33907 | 100 | $0.067814 | $0.001000 | $0.068814 | -$0.020706 |
| gpt-6.2-sol | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17910 | 100 | $0.035820 | $0.001000 | $0.036820 | $0.011288 |
| gpt-6.2-sol | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 12878 | 100 | $0.025756 | $0.001000 | $0.026756 | $0.021352 |
| gpt-6.2-sol | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44888 | 107 | $0.089776 | $0.001070 | $0.090846 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74714 | 107 | $0.149428 | $0.001070 | $0.150498 | -$0.059652 |
| gpt-6.2-sol | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28274 | 107 | $0.056548 | $0.001070 | $0.057618 | $0.033228 |
| gpt-6.2-sol | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25628 | 107 | $0.051256 | $0.001070 | $0.052326 | $0.038520 |
| gpt-6.2-sol | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 907 | 5 | $0.001814 | $0.000050 | $0.001864 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1394 | 5 | $0.002788 | $0.000050 | $0.002838 | -$0.000974 |
| gpt-6.2-sol | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 694 | 5 | $0.001388 | $0.000050 | $0.001438 | $0.000426 |
| gpt-6.2-sol | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 556 | 5 | $0.001112 | $0.000050 | $0.001162 | $0.000702 |
| gpt-6.2-sol | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 794 | 5 | $0.001588 | $0.000050 | $0.001638 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1209 | 5 | $0.002418 | $0.000050 | $0.002468 | -$0.000830 |
| gpt-6.2-sol | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 624 | 5 | $0.001248 | $0.000050 | $0.001298 | $0.000340 |
| gpt-6.2-sol | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 503 | 5 | $0.001006 | $0.000050 | $0.001056 | $0.000582 |
| gpt-6.2-sol | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1028 | 5 | $0.002056 | $0.000050 | $0.002106 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1587 | 5 | $0.003174 | $0.000050 | $0.003224 | -$0.001118 |
| gpt-6.2-sol | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 770 | 5 | $0.001540 | $0.000050 | $0.001590 | $0.000516 |
| gpt-6.2-sol | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 617 | 5 | $0.001234 | $0.000050 | $0.001284 | $0.000822 |
| gpt-6.2-sol | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 902 | 5 | $0.001804 | $0.000050 | $0.001854 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1386 | 5 | $0.002772 | $0.000050 | $0.002822 | -$0.000968 |
| gpt-6.2-sol | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 691 | 5 | $0.001382 | $0.000050 | $0.001432 | $0.000422 |
| gpt-6.2-sol | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 553 | 5 | $0.001106 | $0.000050 | $0.001156 | $0.000698 |
| gpt-6.2-sol | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 870 | 5 | $0.001740 | $0.000050 | $0.001790 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1345 | 5 | $0.002690 | $0.000050 | $0.002740 | -$0.000950 |
| gpt-6.2-sol | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 665 | 5 | $0.001330 | $0.000050 | $0.001380 | $0.000410 |
| gpt-6.2-sol | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 531 | 5 | $0.001062 | $0.000050 | $0.001112 | $0.000678 |

## Accuracy by question type

Dropped incomplete questions are counted once per model and question type across selected formats, so the same count appears on each format row.

| Model | Format | Question type | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Dropped incomplete questions | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.2-sol | json-compact | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 416690 | 561 | $0.833380 | $0.005610 | $0.838990 | 0 | $0.000000 |
| gpt-6.2-sol | json-pretty | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 613183 | 561 | $1.226366 | $0.005610 | $1.231976 | 0 | -$0.392986 |
| gpt-6.2-sol | toon | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 367659 | 561 | $0.735318 | $0.005610 | $0.740928 | 0 | $0.098062 |
| gpt-6.2-sol | terset | field-retrieval | 92 | 92 | 100.00% | 95.99% to 100.00% | 225400 | 561 | $0.450800 | $0.005610 | $0.456410 | 0 | $0.382580 |
| gpt-6.2-sol | json-compact | aggregation | 62 | 63 | 98.41% | 91.54% to 99.72% | 328660 | 8270 | $0.657320 | $0.082700 | $0.740020 | 0 | $0.000000 |
| gpt-6.2-sol | json-pretty | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 471417 | 9306 | $0.942834 | $0.093060 | $1.035894 | 0 | -$0.295874 |
| gpt-6.2-sol | toon | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 294061 | 7958 | $0.588122 | $0.079580 | $0.667702 | 0 | $0.072318 |
| gpt-6.2-sol | terset | aggregation | 61 | 63 | 96.83% | 89.14% to 99.13% | 176668 | 8236 | $0.353336 | $0.082360 | $0.435696 | 0 | $0.304324 |
| gpt-6.2-sol | json-compact | filtering | 46 | 48 | 95.83% | 86.02% to 98.85% | 235747 | 2452 | $0.471494 | $0.024520 | $0.496014 | 0 | $0.000000 |
| gpt-6.2-sol | json-pretty | filtering | 46 | 48 | 95.83% | 86.02% to 98.85% | 349334 | 2561 | $0.698668 | $0.025610 | $0.724278 | 0 | -$0.228264 |
| gpt-6.2-sol | toon | filtering | 46 | 48 | 95.83% | 86.02% to 98.85% | 209518 | 2147 | $0.419036 | $0.021470 | $0.440506 | 0 | $0.055508 |
| gpt-6.2-sol | terset | filtering | 47 | 48 | 97.92% | 89.10% to 99.63% | 125943 | 2841 | $0.251886 | $0.028410 | $0.280296 | 0 | $0.215718 |
| gpt-6.2-sol | json-compact | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 174827 | 482 | $0.349654 | $0.004820 | $0.354474 | 0 | $0.000000 |
| gpt-6.2-sol | json-pretty | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 257493 | 687 | $0.514986 | $0.006870 | $0.521856 | 0 | -$0.167382 |
| gpt-6.2-sol | toon | structure-awareness | 36 | 36 | 100.00% | 90.36% to 100.00% | 148142 | 296 | $0.296284 | $0.002960 | $0.299244 | 0 | $0.055230 |
| gpt-6.2-sol | terset | structure-awareness | 35 | 36 | 97.22% | 85.83% to 99.51% | 93079 | 302 | $0.186158 | $0.003020 | $0.189178 | 0 | $0.165296 |
| gpt-6.2-sol | json-compact | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 4501 | 25 | $0.009002 | $0.000250 | $0.009252 | 0 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation | 3 | 5 | 60.00% | 23.07% to 88.24% | 6921 | 25 | $0.013842 | $0.000250 | $0.014092 | 0 | -$0.004840 |
| gpt-6.2-sol | toon | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 3444 | 25 | $0.006888 | $0.000250 | $0.007138 | 0 | $0.002114 |
| gpt-6.2-sol | terset | structural-validation | 5 | 5 | 100.00% | 56.55% to 100.00% | 2760 | 25 | $0.005520 | $0.000250 | $0.005770 | 0 | $0.003482 |
