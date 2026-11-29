# Accuracy benchmark: mixed-rows-sol-2026-11-29

Status: complete. Mode: http. Recorded 600/600 calls.
Terset format: 1.2.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gpt-6.2-sol).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.2-sol | json-compact | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 1378068 | 13239 | $2.756136 | $0.132390 | $2.888526 | $0.000000 |
| gpt-6.2-sol | json-compact | deploy-log | 200 | 200 | 100.00% | 98.12% to 100.00% | 1378068 | 13239 | $2.756136 | $0.132390 | $2.888526 | $0.000000 |
| gpt-6.2-sol | toon | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 1567468 | 12420 | $3.134936 | $0.124200 | $3.259136 | -$0.370610 |
| gpt-6.2-sol | toon | deploy-log | 200 | 200 | 100.00% | 98.12% to 100.00% | 1567468 | 12420 | $3.134936 | $0.124200 | $3.259136 | -$0.370610 |
| gpt-6.2-sol | terset | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 1271868 | 13191 | $2.543736 | $0.131910 | $2.675646 | $0.212880 |
| gpt-6.2-sol | terset | deploy-log | 200 | 200 | 100.00% | 98.12% to 100.00% | 1271868 | 13191 | $2.543736 | $0.131910 | $2.675646 | $0.212880 |

## Paired accuracy

The gap is Terset accuracy minus the comparison format accuracy. The 95% paired interval uses conservative exact bounds.
McNemar p-values are exact and two-sided. Questions share datasets, so use these results descriptively.

| Model | Comparison format | Paired questions | Only Terset correct | Only comparison correct | Gap (pp) | Paired 95% CI (pp) | McNemar p |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| gpt-6.2-sol | json-compact | 200 | 0 | 0 | 0.00 | -2.17 to 2.17 | 1 |
| gpt-6.2-sol | toon | 200 | 0 | 0 | 0.00 | -2.17 to 2.17 | 1 |
