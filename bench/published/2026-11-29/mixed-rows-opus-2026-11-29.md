# Accuracy benchmark: mixed-rows-opus-2026-11-29

Status: complete. Mode: http. Recorded 600/600 calls.
Terset format: 1.2.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 400 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 198 | 200 | 99.00% | 96.43% to 99.73% | 2109669 | 60416 | $8.438676 | $1.208320 | $9.646996 | $0.000000 |
| claude-opus-5-5 | json-compact | deploy-log | 198 | 200 | 99.00% | 96.43% to 99.73% | 2109669 | 60416 | $8.438676 | $1.208320 | $9.646996 | $0.000000 |
| claude-opus-5-5 | toon | ALL | 196 | 200 | 98.00% | 94.97% to 99.22% | 1957069 | 56390 | $7.828276 | $1.127800 | $8.956076 | $0.690920 |
| claude-opus-5-5 | toon | deploy-log | 196 | 200 | 98.00% | 94.97% to 99.22% | 1957069 | 56390 | $7.828276 | $1.127800 | $8.956076 | $0.690920 |
| claude-opus-5-5 | terset | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 1948469 | 60928 | $7.793876 | $1.218560 | $9.012436 | $0.634560 |
| claude-opus-5-5 | terset | deploy-log | 200 | 200 | 100.00% | 98.12% to 100.00% | 1948469 | 60928 | $7.793876 | $1.218560 | $9.012436 | $0.634560 |

## Paired accuracy

The gap is Terset accuracy minus the comparison format accuracy. The 95% paired interval uses conservative exact bounds.
McNemar p-values are exact and two-sided. Questions share datasets, so use these results descriptively.

| Model | Comparison format | Paired questions | Only Terset correct | Only comparison correct | Gap (pp) | Paired 95% CI (pp) | McNemar p |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| claude-opus-5-5 | json-compact | 200 | 2 | 0 | 1.00 | -2.08 to 4.00 | 0.500 |
| claude-opus-5-5 | toon | 200 | 4 | 0 | 2.00 | -1.72 to 5.54 | 0.125 |
