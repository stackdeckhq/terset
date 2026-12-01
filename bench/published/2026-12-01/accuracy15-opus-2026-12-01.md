# Accuracy benchmark: accuracy15-opus-2026-12-01

Status: complete. Mode: http. Recorded 976/976 calls.
Terset format: 1.5.
Terset rules: on.
Results are published as measured.
Stop reason: none.

Input reservation exceeded: 267 calls.

Comparisons include only questions complete in every selected format for each model. Unstarted questions are not counted as dropped.
Dropped incomplete questions: 0 (model claude-opus-5-5).

API-equivalent USD uses configured list prices and reported tokens for completed calls. Failed requests may have unreported charges. Reservations are budget accounting, not measured spend.

Wilson 95% intervals describe each observed proportion. Questions share datasets, so intervals are descriptive and do not prove differences between formats.

| Model | Format | Dataset | Correct | Total | Accuracy | Wilson 95% | Input tokens | Output tokens | Input cost (USD) | Output cost (USD) | Total cost (USD) | Saving vs compact JSON (USD) |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude-opus-5-5 | json-compact | ALL | 241 | 244 | 98.77% | 96.45% to 99.58% | 1796661 | 50110 | $7.186644 | $1.002200 | $8.188844 | $0.000000 |
| claude-opus-5-5 | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 280558 | 8309 | $1.122232 | $0.166180 | $1.288412 | $0.000000 |
| claude-opus-5-5 | json-pretty | ALL | 241 | 244 | 98.77% | 96.45% to 99.58% | 2334345 | 49588 | $9.337380 | $0.991760 | $10.329140 | -$2.140296 |
| claude-opus-5-5 | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 379409 | 8698 | $1.517636 | $0.173960 | $1.691596 | -$0.403184 |
| claude-opus-5-5 | toon | ALL | 242 | 244 | 99.18% | 97.06% to 99.77% | 1400264 | 44016 | $5.601056 | $0.880320 | $6.481376 | $1.707468 |
| claude-opus-5-5 | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 174737 | 8091 | $0.698948 | $0.161820 | $0.860768 | $0.427644 |
| claude-opus-5-5 | terset | ALL | 242 | 244 | 99.18% | 97.06% to 99.77% | 1128151 | 47479 | $4.512604 | $0.949580 | $5.462184 | $2.726660 |
| claude-opus-5-5 | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 166250 | 8467 | $0.665000 | $0.169340 | $0.834340 | $0.454072 |
| claude-opus-5-5 | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 471529 | 6675 | $1.886116 | $0.133500 | $2.019616 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 637374 | 6408 | $2.549496 | $0.128160 | $2.677656 | -$0.658040 |
| claude-opus-5-5 | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 431800 | 5291 | $1.727200 | $0.105820 | $1.833020 | $0.186596 |
| claude-opus-5-5 | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 286537 | 5355 | $1.146148 | $0.107100 | $1.253248 | $0.766368 |
| claude-opus-5-5 | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 102524 | 8775 | $0.410096 | $0.175500 | $0.585596 | $0.000000 |
| claude-opus-5-5 | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 142454 | 8011 | $0.569816 | $0.160220 | $0.730036 | -$0.144440 |
| claude-opus-5-5 | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 55754 | 7793 | $0.223016 | $0.155860 | $0.378876 | $0.206720 |
| claude-opus-5-5 | terset | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 50684 | 8645 | $0.202736 | $0.172900 | $0.375636 | $0.209960 |
| claude-opus-5-5 | json-compact | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 562092 | 17209 | $2.248368 | $0.344180 | $2.592548 | $0.000000 |
| claude-opus-5-5 | json-pretty | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 681420 | 17099 | $2.725680 | $0.341980 | $3.067660 | -$0.475112 |
| claude-opus-5-5 | toon | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 385278 | 14683 | $1.541112 | $0.293660 | $1.834772 | $0.757776 |
| claude-opus-5-5 | terset | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 376302 | 15877 | $1.505208 | $0.317540 | $1.822748 | $0.769800 |
| claude-opus-5-5 | json-compact | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 221159 | 7978 | $0.884636 | $0.159560 | $1.044196 | $0.000000 |
| claude-opus-5-5 | json-pretty | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 282509 | 8258 | $1.130036 | $0.165160 | $1.295196 | -$0.251000 |
| claude-opus-5-5 | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 236309 | 7532 | $0.945236 | $0.150640 | $1.095876 | -$0.051680 |
| claude-opus-5-5 | terset | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 138359 | 8001 | $0.553436 | $0.160020 | $0.713456 | $0.330740 |
| claude-opus-5-5 | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 34933 | 283 | $0.139732 | $0.005660 | $0.145392 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 46185 | 190 | $0.184740 | $0.003800 | $0.188540 | -$0.043148 |
| claude-opus-5-5 | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 36499 | 106 | $0.145996 | $0.002120 | $0.148116 | -$0.002724 |
| claude-opus-5-5 | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 35397 | 183 | $0.141588 | $0.003660 | $0.145248 | $0.000144 |
| claude-opus-5-5 | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 39017 | 98 | $0.156068 | $0.001960 | $0.158028 | $0.000000 |
| claude-opus-5-5 | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 48707 | 97 | $0.194828 | $0.001940 | $0.196768 | -$0.038740 |
| claude-opus-5-5 | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 24703 | 192 | $0.098812 | $0.003840 | $0.102652 | $0.055376 |
| claude-opus-5-5 | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 22629 | 242 | $0.090516 | $0.004840 | $0.095356 | $0.062672 |
| claude-opus-5-5 | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 76919 | 541 | $0.307676 | $0.010820 | $0.318496 | $0.000000 |
| claude-opus-5-5 | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 105917 | 658 | $0.423668 | $0.013160 | $0.436828 | -$0.118332 |
| claude-opus-5-5 | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 49343 | 116 | $0.197372 | $0.002320 | $0.199692 | $0.118804 |
| claude-opus-5-5 | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 46787 | 467 | $0.187148 | $0.009340 | $0.196488 | $0.122008 |
| claude-opus-5-5 | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1599 | 57 | $0.006396 | $0.001140 | $0.007536 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 2090 | 74 | $0.008360 | $0.001480 | $0.009840 | -$0.002304 |
| claude-opus-5-5 | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1178 | 71 | $0.004712 | $0.001420 | $0.006132 | $0.001404 |
| claude-opus-5-5 | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1051 | 93 | $0.004204 | $0.001860 | $0.006064 | $0.001472 |
| claude-opus-5-5 | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1409 | 75 | $0.005636 | $0.001500 | $0.007136 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1828 | 65 | $0.007312 | $0.001300 | $0.008612 | -$0.001476 |
| claude-opus-5-5 | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 1069 | 4 | $0.004276 | $0.000080 | $0.004356 | $0.002780 |
| claude-opus-5-5 | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 945 | 25 | $0.003780 | $0.000500 | $0.004280 | $0.002856 |
| claude-opus-5-5 | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1799 | 51 | $0.007196 | $0.001020 | $0.008216 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 2362 | 4 | $0.009448 | $0.000080 | $0.009528 | -$0.001312 |
| claude-opus-5-5 | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 1297 | 32 | $0.005188 | $0.000640 | $0.005828 | $0.002388 |
| claude-opus-5-5 | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 1167 | 34 | $0.004668 | $0.000680 | $0.005348 | $0.002868 |
| claude-opus-5-5 | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1592 | 22 | $0.006368 | $0.000440 | $0.006808 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 2080 | 22 | $0.008320 | $0.000440 | $0.008760 | -$0.001952 |
| claude-opus-5-5 | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1175 | 65 | $0.004700 | $0.001300 | $0.006000 | $0.000808 |
| claude-opus-5-5 | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1048 | 40 | $0.004192 | $0.000800 | $0.004992 | $0.001816 |
| claude-opus-5-5 | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1531 | 37 | $0.006124 | $0.000740 | $0.006864 | $0.000000 |
| claude-opus-5-5 | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 2010 | 4 | $0.008040 | $0.000080 | $0.008120 | -$0.001256 |
| claude-opus-5-5 | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1122 | 40 | $0.004488 | $0.000800 | $0.005288 | $0.001576 |
| claude-opus-5-5 | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 995 | 50 | $0.003980 | $0.001000 | $0.004980 | $0.001884 |
