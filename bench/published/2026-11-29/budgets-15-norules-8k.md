# Accuracy benchmark: budgets-15-norules-8k

Status: complete. Mode: http. Recorded 360/360 calls.
Terset format: 1.5.
Terset rules: off.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 180 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).
Dropped incomplete questions: 0 (model gpt-6.2-sol).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | terset | ALL | 179 | 180 | 99.44% | 96.92% to 99.90% | 688769 | 4947 | $2.755076 | $0.098940 | $2.854016 |  |
| claude-opus-5-5 | terset | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 67314 | 420 | $0.269256 | $0.008400 | $0.277656 |  |
| gpt-6.2-sol | terset | ALL | 180 | 180 | 100.00% | 97.91% to 100.00% | 524970 | 3005 | $1.049940 | $0.030050 | $1.079990 |  |
| gpt-6.2-sol | terset | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 50680 | 405 | $0.101360 | $0.004050 | $0.105410 |  |
| claude-opus-5-5 | terset | budget-uniform-300 | 30 | 30 | 100.00% | 88.65% to 100.00% | 258594 | 1630 | $1.034376 | $0.032600 | $1.066976 |  |
| gpt-6.2-sol | terset | budget-uniform-300 | 30 | 30 | 100.00% | 88.65% to 100.00% | 202959 | 770 | $0.405918 | $0.007700 | $0.413618 |  |
| claude-opus-5-5 | terset | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 91945 | 691 | $0.367780 | $0.013820 | $0.381600 |  |
| gpt-6.2-sol | terset | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 67000 | 475 | $0.134000 | $0.004750 | $0.138750 |  |
| claude-opus-5-5 | terset | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 102478 | 964 | $0.409912 | $0.019280 | $0.429192 |  |
| gpt-6.2-sol | terset | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 77741 | 507 | $0.155482 | $0.005070 | $0.160552 |  |
| claude-opus-5-5 | terset | budget-small-accounts | 29 | 30 | 96.67% | 83.33% to 99.41% | 43524 | 267 | $0.174096 | $0.005340 | $0.179436 |  |
| gpt-6.2-sol | terset | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 30490 | 262 | $0.060980 | $0.002620 | $0.063600 |  |
| claude-opus-5-5 | terset | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 124914 | 975 | $0.499656 | $0.019500 | $0.519156 |  |
| gpt-6.2-sol | terset | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 96100 | 586 | $0.192200 | $0.005860 | $0.198060 |  |
