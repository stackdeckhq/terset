# Accuracy benchmark: budgets-15-rules-8k

Status: complete. Mode: http. Recorded 1080/1080 calls.
Terset format: 1.5.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 540 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).
Dropped incomplete questions: 0 (model gpt-6.2-sol).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 180 | 180 | 100.00% | 97.91% to 100.00% | 1331999 | 8969 | $5.327996 | $0.179380 | $5.507376 | $0.000000 |
| claude-opus-5-5 | json-compact | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 125784 | 787 | $0.503136 | $0.015740 | $0.518876 | $0.000000 |
| claude-opus-5-5 | toon | ALL | 176 | 180 | 97.78% | 94.43% to 99.13% | 956279 | 7759 | $3.825116 | $0.155180 | $3.980296 | $1.527080 |
| claude-opus-5-5 | toon | budget-uniform-80 | 29 | 30 | 96.67% | 83.33% to 99.41% | 81564 | 1153 | $0.326256 | $0.023060 | $0.349316 | $0.169560 |
| claude-opus-5-5 | terset | ALL | 178 | 180 | 98.89% | 96.04% to 99.69% | 700379 | 7853 | $2.801516 | $0.157060 | $2.958576 | $2.548800 |
| claude-opus-5-5 | terset | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 68934 | 964 | $0.275736 | $0.019280 | $0.295016 | $0.223860 |
| gpt-6.2-sol | json-compact | ALL | 179 | 180 | 99.44% | 96.92% to 99.90% | 844380 | 3162 | $1.688760 | $0.031620 | $1.720380 | $0.000000 |
| gpt-6.2-sol | json-compact | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 80200 | 410 | $0.160400 | $0.004100 | $0.164500 | $0.000000 |
| gpt-6.2-sol | toon | ALL | 180 | 180 | 100.00% | 97.91% to 100.00% | 740790 | 2898 | $1.481580 | $0.028980 | $1.510560 | $0.209820 |
| gpt-6.2-sol | toon | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 61180 | 392 | $0.122360 | $0.003920 | $0.126280 | $0.038220 |
| gpt-6.2-sol | terset | ALL | 180 | 180 | 100.00% | 97.91% to 100.00% | 532530 | 3037 | $1.065060 | $0.030370 | $1.095430 | $0.624950 |
| gpt-6.2-sol | terset | budget-uniform-80 | 30 | 30 | 100.00% | 88.65% to 100.00% | 51730 | 400 | $0.103460 | $0.004000 | $0.107460 | $0.057040 |
| claude-opus-5-5 | json-compact | budget-uniform-300 | 30 | 30 | 100.00% | 88.65% to 100.00% | 527184 | 3026 | $2.108736 | $0.060520 | $2.169256 | $0.000000 |
| claude-opus-5-5 | toon | budget-uniform-300 | 29 | 30 | 96.67% | 83.33% to 99.41% | 278094 | 2624 | $1.112376 | $0.052480 | $1.164856 | $1.004400 |
| claude-opus-5-5 | terset | budget-uniform-300 | 29 | 30 | 96.67% | 83.33% to 99.41% | 260214 | 2451 | $1.040856 | $0.049020 | $1.089876 | $1.079380 |
| gpt-6.2-sol | json-compact | budget-uniform-300 | 29 | 30 | 96.67% | 83.33% to 99.41% | 333579 | 762 | $0.667158 | $0.007620 | $0.674778 | $0.000000 |
| gpt-6.2-sol | toon | budget-uniform-300 | 30 | 30 | 100.00% | 88.65% to 100.00% | 217809 | 737 | $0.435618 | $0.007370 | $0.442988 | $0.231790 |
| gpt-6.2-sol | terset | budget-uniform-300 | 30 | 30 | 100.00% | 88.65% to 100.00% | 204009 | 830 | $0.408018 | $0.008300 | $0.416318 | $0.258460 |
| claude-opus-5-5 | json-compact | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 166825 | 1644 | $0.667300 | $0.032880 | $0.700180 | $0.000000 |
| claude-opus-5-5 | toon | budget-notes | 29 | 30 | 96.67% | 83.33% to 99.41% | 178015 | 1324 | $0.712060 | $0.026480 | $0.738540 | -$0.038360 |
| claude-opus-5-5 | terset | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 93865 | 1225 | $0.375460 | $0.024500 | $0.399960 | $0.300220 |
| gpt-6.2-sol | json-compact | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 104950 | 562 | $0.209900 | $0.005620 | $0.215520 | $0.000000 |
| gpt-6.2-sol | toon | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 139780 | 474 | $0.279560 | $0.004740 | $0.284300 | -$0.068780 |
| gpt-6.2-sol | terset | budget-notes | 30 | 30 | 100.00% | 88.65% to 100.00% | 68200 | 481 | $0.136400 | $0.004810 | $0.141210 | $0.074310 |
| claude-opus-5-5 | json-compact | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 201478 | 1525 | $0.805912 | $0.030500 | $0.836412 | $0.000000 |
| claude-opus-5-5 | toon | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 215908 | 1243 | $0.863632 | $0.024860 | $0.888492 | -$0.052080 |
| claude-opus-5-5 | terset | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 104758 | 1378 | $0.419032 | $0.027560 | $0.446592 | $0.389820 |
| gpt-6.2-sol | json-compact | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 127631 | 515 | $0.255262 | $0.005150 | $0.260412 | $0.000000 |
| gpt-6.2-sol | toon | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 169361 | 458 | $0.338722 | $0.004580 | $0.343302 | -$0.082890 |
| gpt-6.2-sol | terset | budget-fringe | 30 | 30 | 100.00% | 88.65% to 100.00% | 79241 | 508 | $0.158482 | $0.005080 | $0.163562 | $0.096850 |
| claude-opus-5-5 | json-compact | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 78534 | 378 | $0.314136 | $0.007560 | $0.321696 | $0.000000 |
| claude-opus-5-5 | toon | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 63084 | 300 | $0.252336 | $0.006000 | $0.258336 | $0.063360 |
| claude-opus-5-5 | terset | budget-small-accounts | 29 | 30 | 96.67% | 83.33% to 99.41% | 45444 | 362 | $0.181776 | $0.007240 | $0.189016 | $0.132680 |
| gpt-6.2-sol | json-compact | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 48250 | 292 | $0.096500 | $0.002920 | $0.099420 | $0.000000 |
| gpt-6.2-sol | toon | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 45010 | 263 | $0.090020 | $0.002630 | $0.092650 | $0.006770 |
| gpt-6.2-sol | terset | budget-small-accounts | 30 | 30 | 100.00% | 88.65% to 100.00% | 31690 | 284 | $0.063380 | $0.002840 | $0.066220 | $0.033200 |
| claude-opus-5-5 | json-compact | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 232194 | 1609 | $0.928776 | $0.032180 | $0.960956 | $0.000000 |
| claude-opus-5-5 | toon | budget-payments | 29 | 30 | 96.67% | 83.33% to 99.41% | 139614 | 1115 | $0.558456 | $0.022300 | $0.580756 | $0.380200 |
| claude-opus-5-5 | terset | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 127164 | 1473 | $0.508656 | $0.029460 | $0.538116 | $0.422840 |
| gpt-6.2-sol | json-compact | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 149770 | 621 | $0.299540 | $0.006210 | $0.305750 | $0.000000 |
| gpt-6.2-sol | toon | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 107650 | 574 | $0.215300 | $0.005740 | $0.221040 | $0.084710 |
| gpt-6.2-sol | terset | budget-payments | 30 | 30 | 100.00% | 88.65% to 100.00% | 97660 | 534 | $0.195320 | $0.005340 | $0.200660 | $0.105090 |

## Paired accuracy

The gap is Terset accuracy minus the comparison format accuracy. The 95% paired interval uses conservative exact bounds.
McNemar p-values are exact and two-sided. Questions share datasets, so use these results descriptively.

| Model | Comparison format | Paired questions | Only Terset correct | Only comparison correct | Gap (pp) | Paired 95% CI (pp) | McNemar p |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| claude-opus-5-5 | json-compact | 180 | 0 | 2 | -1.11 | -4.44 to 2.31 | 0.500 |
| claude-opus-5-5 | toon | 180 | 4 | 2 | 1.11 | -3.94 to 6.05 | 0.688 |
| gpt-6.2-sol | json-compact | 180 | 1 | 0 | 0.56 | -2.40 to 3.49 | 1 |
| gpt-6.2-sol | toon | 180 | 0 | 0 | 0.00 | -2.41 to 2.41 | 1 |
