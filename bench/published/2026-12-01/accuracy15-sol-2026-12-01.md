# Accuracy benchmark: accuracy15-sol-2026-12-01

Status: complete. Mode: http. Recorded 976/976 calls.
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
| gpt-6.2-sol | json-compact | ALL | 238 | 244 | 97.54% | 94.74% to 98.87% | 1158229 | 14244 | $2.316458 | $0.142440 | $2.458898 | $0.000000 |
| gpt-6.2-sol | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 165713 | 2250 | $0.331426 | $0.022500 | $0.353926 | $0.000000 |
| gpt-6.2-sol | json-pretty | ALL | 239 | 244 | 97.95% | 95.29% to 99.12% | 1696152 | 13828 | $3.392304 | $0.138280 | $3.530584 | -$1.071686 |
| gpt-6.2-sol | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264400 | 2470 | $0.528800 | $0.024700 | $0.553500 | -$0.199574 |
| gpt-6.2-sol | toon | ALL | 239 | 244 | 97.95% | 95.29% to 99.12% | 1020628 | 12272 | $2.041256 | $0.122720 | $2.163976 | $0.294922 |
| gpt-6.2-sol | toon | tabular | 40 | 41 | 97.56% | 87.40% to 99.57% | 109256 | 2214 | $0.218512 | $0.022140 | $0.240652 | $0.113274 |
| gpt-6.2-sol | terset | ALL | 241 | 244 | 98.77% | 96.45% to 99.58% | 790477 | 12904 | $1.580954 | $0.129040 | $1.709994 | $0.748904 |
| gpt-6.2-sol | terset | tabular | 39 | 41 | 95.12% | 83.86% to 98.65% | 97489 | 2371 | $0.194978 | $0.023710 | $0.218688 | $0.135238 |
| gpt-6.2-sol | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 291387 | 1526 | $0.582774 | $0.015260 | $0.598034 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 456781 | 1662 | $0.913562 | $0.016620 | $0.930182 | -$0.332148 |
| gpt-6.2-sol | toon | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 309632 | 1722 | $0.619264 | $0.017220 | $0.636484 | -$0.038450 |
| gpt-6.2-sol | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 191347 | 1703 | $0.382694 | $0.017030 | $0.399724 | $0.198310 |
| gpt-6.2-sol | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 73721 | 2511 | $0.147442 | $0.025110 | $0.172552 | $0.000000 |
| gpt-6.2-sol | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 113531 | 2355 | $0.227062 | $0.023550 | $0.250612 | -$0.078060 |
| gpt-6.2-sol | toon | analytics | 29 | 30 | 96.67% | 83.33% to 99.41% | 51011 | 2221 | $0.102022 | $0.022210 | $0.124232 | $0.048320 |
| gpt-6.2-sol | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 45191 | 2133 | $0.090382 | $0.021330 | $0.111712 | $0.060840 |
| gpt-6.2-sol | json-compact | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 387862 | 5761 | $0.775724 | $0.057610 | $0.833334 | $0.000000 |
| gpt-6.2-sol | json-pretty | github | 31 | 33 | 93.94% | 80.39% to 98.32% | 509962 | 5394 | $1.019924 | $0.053940 | $1.073864 | -$0.240530 |
| gpt-6.2-sol | toon | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 300940 | 4223 | $0.601880 | $0.042230 | $0.644110 | $0.189224 |
| gpt-6.2-sol | terset | github | 33 | 33 | 100.00% | 89.57% to 100.00% | 289258 | 4825 | $0.578516 | $0.048250 | $0.626766 | $0.206568 |
| gpt-6.2-sol | json-compact | event-logs | 28 | 30 | 93.33% | 78.68% to 98.15% | 147793 | 1628 | $0.295586 | $0.016280 | $0.311866 | $0.000000 |
| gpt-6.2-sol | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 206773 | 1557 | $0.413546 | $0.015570 | $0.429116 | -$0.117250 |
| gpt-6.2-sol | toon | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 178393 | 1502 | $0.356786 | $0.015020 | $0.371806 | -$0.059940 |
| gpt-6.2-sol | terset | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 102643 | 1482 | $0.205286 | $0.014820 | $0.220106 | $0.091760 |
| gpt-6.2-sol | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19170 | 166 | $0.038340 | $0.001660 | $0.040000 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29523 | 158 | $0.059046 | $0.001580 | $0.060626 | -$0.020626 |
| gpt-6.2-sol | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22128 | 158 | $0.044256 | $0.001580 | $0.045836 | -$0.005836 |
| gpt-6.2-sol | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 20214 | 158 | $0.040428 | $0.001580 | $0.042008 | -$0.002008 |
| gpt-6.2-sol | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23401 | 268 | $0.046802 | $0.002680 | $0.049482 | $0.000000 |
| gpt-6.2-sol | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33754 | 100 | $0.067508 | $0.001000 | $0.068508 | -$0.019026 |
| gpt-6.2-sol | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17757 | 100 | $0.035514 | $0.001000 | $0.036514 | $0.012968 |
| gpt-6.2-sol | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 15581 | 100 | $0.031162 | $0.001000 | $0.032162 | $0.017320 |
| gpt-6.2-sol | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44726 | 109 | $0.089452 | $0.001090 | $0.090542 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74552 | 107 | $0.149104 | $0.001070 | $0.150174 | -$0.059632 |
| gpt-6.2-sol | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28112 | 107 | $0.056224 | $0.001070 | $0.057294 | $0.033248 |
| gpt-6.2-sol | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 25934 | 107 | $0.051868 | $0.001070 | $0.052938 | $0.037604 |
| gpt-6.2-sol | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 898 | 5 | $0.001796 | $0.000050 | $0.001846 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1385 | 5 | $0.002770 | $0.000050 | $0.002820 | -$0.000974 |
| gpt-6.2-sol | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 685 | 5 | $0.001370 | $0.000050 | $0.001420 | $0.000426 |
| gpt-6.2-sol | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 569 | 5 | $0.001138 | $0.000050 | $0.001188 | $0.000658 |
| gpt-6.2-sol | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 785 | 5 | $0.001570 | $0.000050 | $0.001620 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1200 | 5 | $0.002400 | $0.000050 | $0.002450 | -$0.000830 |
| gpt-6.2-sol | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 615 | 5 | $0.001230 | $0.000050 | $0.001280 | $0.000340 |
| gpt-6.2-sol | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 506 | 5 | $0.001012 | $0.000050 | $0.001062 | $0.000558 |
| gpt-6.2-sol | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1019 | 5 | $0.002038 | $0.000050 | $0.002088 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1578 | 5 | $0.003156 | $0.000050 | $0.003206 | -$0.001118 |
| gpt-6.2-sol | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 761 | 5 | $0.001522 | $0.000050 | $0.001572 | $0.000516 |
| gpt-6.2-sol | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 639 | 5 | $0.001278 | $0.000050 | $0.001328 | $0.000760 |
| gpt-6.2-sol | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 893 | 5 | $0.001786 | $0.000050 | $0.001836 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1377 | 5 | $0.002754 | $0.000050 | $0.002804 | -$0.000968 |
| gpt-6.2-sol | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 682 | 5 | $0.001364 | $0.000050 | $0.001414 | $0.000422 |
| gpt-6.2-sol | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 566 | 5 | $0.001132 | $0.000050 | $0.001182 | $0.000654 |
| gpt-6.2-sol | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 861 | 5 | $0.001722 | $0.000050 | $0.001772 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1336 | 5 | $0.002672 | $0.000050 | $0.002722 | -$0.000950 |
| gpt-6.2-sol | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 656 | 5 | $0.001312 | $0.000050 | $0.001362 | $0.000410 |
| gpt-6.2-sol | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 540 | 5 | $0.001080 | $0.000050 | $0.001130 | $0.000642 |
