# Accuracy benchmark: real400-weather15-opus-2026-11-30

Status: complete. Mode: http. Recorded 200/200 calls.
Terset format: 1.5.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 0 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | terset | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 6419104 | 40806 | $25.676416 | $0.816120 | $26.492536 |  |
| claude-opus-5-5 | terset | nws-gridpoint | 200 | 200 | 100.00% | 98.12% to 100.00% | 6419104 | 40806 | $25.676416 | $0.816120 | $26.492536 |  |
