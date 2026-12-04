# Accuracy benchmark: accuracy16-opus-2026-12-04

Status: complete. Mode: http. Recorded 976/976 calls.
Terset format: 1.6.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 822 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1766161 | 48154 | $7.064644 | $0.963080 | $8.027724 | $0.000000 |
| claude-opus-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 275433 | 8068 | $1.101732 | $0.161360 | $1.263092 | $0.000000 |
| claude-opus-5-5 | json-pretty | ALL | 239 | 244 | 97.95% | 95.29% to 99.12% | 2303845 | 47872 | $9.215380 | $0.957440 | $10.172820 | -$2.145096 |
| claude-opus-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 374284 | 8321 | $1.497136 | $0.166420 | $1.663556 | -$0.400464 |
| claude-opus-5-5 | toon | ALL | 242 | 244 | 99.18% | 97.06% to 99.77% | 1369764 | 43136 | $5.479056 | $0.862720 | $6.341776 | $1.685948 |
| claude-opus-5-5 | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 169612 | 7790 | $0.678448 | $0.155800 | $0.834248 | $0.428844 |
| claude-opus-5-5 | terset | ALL | 238 | 244 | 97.54% | 94.74% to 98.87% | 926994 | 60318 | $3.707976 | $1.206360 | $4.914336 | $3.113388 |
| claude-opus-5-5 | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 136976 | 12635 | $0.547904 | $0.252700 | $0.800604 | $0.462488 |
| claude-opus-5-5 | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 466404 | 6133 | $1.865616 | $0.122660 | $1.988276 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 632249 | 6124 | $2.528996 | $0.122480 | $2.651476 | -$0.663200 |
| claude-opus-5-5 | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 426675 | 5337 | $1.706700 | $0.106740 | $1.813440 | $0.174836 |
| claude-opus-5-5 | terset | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 217903 | 10186 | $0.871612 | $0.203720 | $1.075332 | $0.912944 |
| claude-opus-5-5 | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 98774 | 8263 | $0.395096 | $0.165260 | $0.560356 | $0.000000 |
| claude-opus-5-5 | json-pretty | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 138704 | 8231 | $0.554816 | $0.164620 | $0.719436 | -$0.159080 |
| claude-opus-5-5 | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 52004 | 7501 | $0.208016 | $0.150020 | $0.358036 | $0.202320 |
| claude-opus-5-5 | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 41954 | 10030 | $0.167816 | $0.200600 | $0.368416 | $0.191940 |
| claude-opus-5-5 | json-compact | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 557967 | 16002 | $2.231868 | $0.320040 | $2.551908 | $0.000000 |
| claude-opus-5-5 | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 677295 | 16261 | $2.709180 | $0.325220 | $3.034400 | -$0.482492 |
| claude-opus-5-5 | toon | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 381153 | 15331 | $1.524612 | $0.306620 | $1.831232 | $0.720676 |
| claude-opus-5-5 | terset | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 327627 | 15759 | $1.310508 | $0.315180 | $1.625688 | $0.926220 |
| claude-opus-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 217409 | 8333 | $0.869636 | $0.166660 | $1.036296 | $0.000000 |
| claude-opus-5-5 | json-pretty | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 278759 | 7664 | $1.115036 | $0.153280 | $1.268316 | -$0.232020 |
| claude-opus-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 232559 | 6422 | $0.930236 | $0.128440 | $1.058676 | -$0.022380 |
| claude-opus-5-5 | terset | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 105989 | 9406 | $0.423956 | $0.188120 | $0.612076 | $0.424220 |
| claude-opus-5-5 | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 31308 | 480 | $0.125232 | $0.009600 | $0.134832 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-config | 28 | 29 | 96.55% | 82.82% to 99.39% | 42560 | 313 | $0.170240 | $0.006260 | $0.176500 | -$0.041668 |
| claude-opus-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 32874 | 292 | $0.131496 | $0.005840 | $0.137336 | -$0.002504 |
| claude-opus-5-5 | terset | nested-config | 27 | 29 | 93.10% | 78.04% to 98.09% | 31772 | 547 | $0.127088 | $0.010940 | $0.138028 | -$0.003196 |
| claude-opus-5-5 | json-compact | keyed | 16 | 17 | 94.12% | 73.02% to 98.95% | 36892 | 127 | $0.147568 | $0.002540 | $0.150108 | $0.000000 |
| claude-opus-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 46582 | 81 | $0.186328 | $0.001620 | $0.187948 | -$0.037840 |
| claude-opus-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 22578 | 150 | $0.090312 | $0.003000 | $0.093312 | $0.056796 |
| claude-opus-5-5 | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 18243 | 203 | $0.072972 | $0.004060 | $0.077032 | $0.073076 |
| claude-opus-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74669 | 537 | $0.298676 | $0.010740 | $0.309416 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 103667 | 658 | $0.414668 | $0.013160 | $0.427828 | -$0.118412 |
| claude-opus-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 47093 | 91 | $0.188372 | $0.001820 | $0.190192 | $0.119224 |
| claude-opus-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 42233 | 534 | $0.168932 | $0.010680 | $0.179612 | $0.129804 |
| claude-opus-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1474 | 47 | $0.005896 | $0.000940 | $0.006836 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1965 | 42 | $0.007860 | $0.000840 | $0.008700 | -$0.001864 |
| claude-opus-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1053 | 65 | $0.004212 | $0.001300 | $0.005512 | $0.001324 |
| claude-opus-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 866 | 307 | $0.003464 | $0.006140 | $0.009604 | -$0.002768 |
| claude-opus-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1284 | 48 | $0.005136 | $0.000960 | $0.006096 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1703 | 50 | $0.006812 | $0.001000 | $0.007812 | -$0.001716 |
| claude-opus-5-5 | toon | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 944 | 34 | $0.003776 | $0.000680 | $0.004456 | $0.001640 |
| claude-opus-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 781 | 27 | $0.003124 | $0.000540 | $0.003664 | $0.002432 |
| claude-opus-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1674 | 48 | $0.006696 | $0.000960 | $0.007656 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 2237 | 66 | $0.008948 | $0.001320 | $0.010268 | -$0.002612 |
| claude-opus-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 1172 | 26 | $0.004688 | $0.000520 | $0.005208 | $0.002448 |
| claude-opus-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 968 | 199 | $0.003872 | $0.003980 | $0.007852 | -$0.000196 |
| claude-opus-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1467 | 30 | $0.005868 | $0.000600 | $0.006468 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1955 | 22 | $0.007820 | $0.000440 | $0.008260 | -$0.001792 |
| claude-opus-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1050 | 58 | $0.004200 | $0.001160 | $0.005360 | $0.001108 |
| claude-opus-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 864 | 125 | $0.003456 | $0.002500 | $0.005956 | $0.000512 |
| claude-opus-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1406 | 38 | $0.005624 | $0.000760 | $0.006384 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1885 | 39 | $0.007540 | $0.000780 | $0.008320 | -$0.001936 |
| claude-opus-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 997 | 39 | $0.003988 | $0.000780 | $0.004768 | $0.001616 |
| claude-opus-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 818 | 360 | $0.003272 | $0.007200 | $0.010472 | -$0.004088 |
