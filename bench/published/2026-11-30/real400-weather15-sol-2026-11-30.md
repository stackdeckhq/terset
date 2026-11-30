# Accuracy benchmark: real400-weather15-sol-2026-11-30

Status: complete. Mode: http. Recorded 200/200 calls.
Terset format: 1.5.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model gpt-6.2-sol).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.2-sol | terset | ALL | 199 | 200 | 99.50% | 97.22% to 99.91% | 5771792 | 9454 | $11.543584 | $0.094540 | $11.638124 |  |
| gpt-6.2-sol | terset | nws-gridpoint | 199 | 200 | 99.50% | 97.22% to 99.91% | 5771792 | 9454 | $11.543584 | $0.094540 | $11.638124 |  |
