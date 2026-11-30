# Accuracy benchmark: deploy-log-15-rules

Status: complete. Mode: http. Recorded 400/400 calls.
Terset format: 1.5.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 200 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).
Dropped incomplete questions: 0 (model gpt-6.2-sol).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | terset | ALL | 196 | 200 | 98.00% | 94.97% to 99.22% | 1172869 | 57244 | $4.691476 | $1.144880 | $5.836356 |  |
| claude-opus-5-5 | terset | deploy-log | 196 | 200 | 98.00% | 94.97% to 99.22% | 1172869 | 57244 | $4.691476 | $1.144880 | $5.836356 |  |
| gpt-6.2-sol | terset | ALL | 200 | 200 | 100.00% | 98.12% to 100.00% | 816468 | 13178 | $1.632936 | $0.131780 | $1.764716 |  |
| gpt-6.2-sol | terset | deploy-log | 200 | 200 | 100.00% | 98.12% to 100.00% | 816468 | 13178 | $1.632936 | $0.131780 | $1.764716 |  |
