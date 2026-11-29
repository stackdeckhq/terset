# Accuracy benchmark: mixed-rows-13-opus-2026-11-29

Status: complete. Mode: http. Recorded 200/200 calls.
Terset format: 1.3.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 200 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | terset | ALL | 199 | 200 | 99.50% | 97.22% to 99.91% | 1367869 | 63620 | $5.471476 | $1.272400 | $6.743876 |  |
| claude-opus-5-5 | terset | deploy-log | 199 | 200 | 99.50% | 97.22% to 99.91% | 1367869 | 63620 | $5.471476 | $1.272400 | $6.743876 |  |
