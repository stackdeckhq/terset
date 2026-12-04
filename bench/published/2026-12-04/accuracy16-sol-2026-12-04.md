# Accuracy benchmark: accuracy16-sol-2026-12-04

Status: complete. Mode: http. Recorded 976/976 calls.
Terset format: 1.6.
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
| gpt-6.2-sol | json-compact | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1158229 | 14998 | $2.316458 | $0.149980 | $2.466438 | $0.000000 |
| gpt-6.2-sol | json-compact | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 165713 | 2245 | $0.331426 | $0.022450 | $0.353876 | $0.000000 |
| gpt-6.2-sol | json-pretty | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 1696152 | 15090 | $3.392304 | $0.150900 | $3.543204 | -$1.076766 |
| gpt-6.2-sol | json-pretty | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 264400 | 2385 | $0.528800 | $0.023850 | $0.552650 | -$0.198774 |
| gpt-6.2-sol | toon | ALL | 243 | 244 | 99.59% | 97.72% to 99.93% | 1020628 | 12054 | $2.041256 | $0.120540 | $2.161796 | $0.304642 |
| gpt-6.2-sol | toon | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 109256 | 2119 | $0.218512 | $0.021190 | $0.239702 | $0.114174 |
| gpt-6.2-sol | terset | ALL | 240 | 244 | 98.36% | 95.86% to 99.36% | 688955 | 13307 | $1.377910 | $0.133070 | $1.510980 | $0.955458 |
| gpt-6.2-sol | terset | tabular | 41 | 41 | 100.00% | 91.43% to 100.00% | 84082 | 2862 | $0.168164 | $0.028620 | $0.196784 | $0.157092 |
| gpt-6.2-sol | json-compact | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 291387 | 1419 | $0.582774 | $0.014190 | $0.596964 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested | 40 | 41 | 97.56% | 87.40% to 99.57% | 456781 | 1537 | $0.913562 | $0.015370 | $0.928932 | -$0.331968 |
| gpt-6.2-sol | toon | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 309632 | 1813 | $0.619264 | $0.018130 | $0.637394 | -$0.040430 |
| gpt-6.2-sol | terset | nested | 41 | 41 | 100.00% | 91.43% to 100.00% | 162319 | 1563 | $0.324638 | $0.015630 | $0.340268 | $0.256696 |
| gpt-6.2-sol | json-compact | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 73721 | 2420 | $0.147442 | $0.024200 | $0.171642 | $0.000000 |
| gpt-6.2-sol | json-pretty | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 113531 | 2485 | $0.227062 | $0.024850 | $0.251912 | -$0.080270 |
| gpt-6.2-sol | toon | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 51011 | 2103 | $0.102022 | $0.021030 | $0.123052 | $0.048590 |
| gpt-6.2-sol | terset | analytics | 30 | 30 | 100.00% | 88.65% to 100.00% | 40211 | 2336 | $0.080422 | $0.023360 | $0.103782 | $0.067860 |
| gpt-6.2-sol | json-compact | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 387862 | 6457 | $0.775724 | $0.064570 | $0.840294 | $0.000000 |
| gpt-6.2-sol | json-pretty | github | 33 | 33 | 100.00% | 89.57% to 100.00% | 509962 | 6595 | $1.019924 | $0.065950 | $1.085874 | -$0.245580 |
| gpt-6.2-sol | toon | github | 32 | 33 | 96.97% | 84.68% to 99.46% | 300940 | 4042 | $0.601880 | $0.040420 | $0.642300 | $0.197994 |
| gpt-6.2-sol | terset | github | 30 | 33 | 90.91% | 76.43% to 96.86% | 255994 | 4380 | $0.511988 | $0.043800 | $0.555788 | $0.284506 |
| gpt-6.2-sol | json-compact | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 147793 | 2036 | $0.295586 | $0.020360 | $0.315946 | $0.000000 |
| gpt-6.2-sol | json-pretty | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 206773 | 1709 | $0.413546 | $0.017090 | $0.430636 | -$0.114690 |
| gpt-6.2-sol | toon | event-logs | 30 | 30 | 100.00% | 88.65% to 100.00% | 178393 | 1656 | $0.356786 | $0.016560 | $0.373346 | -$0.057400 |
| gpt-6.2-sol | terset | event-logs | 29 | 30 | 96.67% | 83.33% to 99.41% | 84583 | 1824 | $0.169166 | $0.018240 | $0.187406 | $0.128540 |
| gpt-6.2-sol | json-compact | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 19170 | 137 | $0.038340 | $0.001370 | $0.039710 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 29523 | 129 | $0.059046 | $0.001290 | $0.060336 | -$0.020626 |
| gpt-6.2-sol | toon | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 22128 | 129 | $0.044256 | $0.001290 | $0.045546 | -$0.005836 |
| gpt-6.2-sol | terset | nested-config | 29 | 29 | 100.00% | 88.30% to 100.00% | 20214 | 129 | $0.040428 | $0.001290 | $0.041718 | -$0.002008 |
| gpt-6.2-sol | json-compact | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 23401 | 84 | $0.046802 | $0.000840 | $0.047642 | $0.000000 |
| gpt-6.2-sol | json-pretty | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 33754 | 141 | $0.067508 | $0.001410 | $0.068918 | -$0.021276 |
| gpt-6.2-sol | toon | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 17757 | 83 | $0.035514 | $0.000830 | $0.036344 | $0.011298 |
| gpt-6.2-sol | terset | keyed | 17 | 17 | 100.00% | 81.57% to 100.00% | 14034 | 83 | $0.028068 | $0.000830 | $0.028898 | $0.018744 |
| gpt-6.2-sol | json-compact | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 44726 | 89 | $0.089452 | $0.000890 | $0.090342 | $0.000000 |
| gpt-6.2-sol | json-pretty | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 74552 | 89 | $0.149104 | $0.000890 | $0.149994 | -$0.059652 |
| gpt-6.2-sol | toon | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 28112 | 89 | $0.056224 | $0.000890 | $0.057114 | $0.033228 |
| gpt-6.2-sol | terset | nested-group | 18 | 18 | 100.00% | 82.41% to 100.00% | 24782 | 89 | $0.049564 | $0.000890 | $0.050454 | $0.039888 |
| gpt-6.2-sol | json-compact | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 898 | 4 | $0.001796 | $0.000040 | $0.001836 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 1385 | 4 | $0.002770 | $0.000040 | $0.002810 | -$0.000974 |
| gpt-6.2-sol | toon | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 685 | 4 | $0.001370 | $0.000040 | $0.001410 | $0.000426 |
| gpt-6.2-sol | terset | structural-validation-control | 1 | 1 | 100.00% | 20.65% to 100.00% | 551 | 4 | $0.001102 | $0.000040 | $0.001142 | $0.000694 |
| gpt-6.2-sol | json-compact | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 785 | 4 | $0.001570 | $0.000040 | $0.001610 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-truncated | 0 | 1 | 0.00% | 0.00% to 79.35% | 1200 | 4 | $0.002400 | $0.000040 | $0.002440 | -$0.000830 |
| gpt-6.2-sol | toon | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 615 | 4 | $0.001230 | $0.000040 | $0.001270 | $0.000340 |
| gpt-6.2-sol | terset | structural-validation-truncated | 1 | 1 | 100.00% | 20.65% to 100.00% | 499 | 4 | $0.000998 | $0.000040 | $0.001038 | $0.000572 |
| gpt-6.2-sol | json-compact | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1019 | 4 | $0.002038 | $0.000040 | $0.002078 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-extra-rows | 0 | 1 | 0.00% | 0.00% to 79.35% | 1578 | 4 | $0.003156 | $0.000040 | $0.003196 | -$0.001118 |
| gpt-6.2-sol | toon | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 761 | 4 | $0.001522 | $0.000040 | $0.001562 | $0.000516 |
| gpt-6.2-sol | terset | structural-validation-extra-rows | 1 | 1 | 100.00% | 20.65% to 100.00% | 612 | 4 | $0.001224 | $0.000040 | $0.001264 | $0.000814 |
| gpt-6.2-sol | json-compact | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 893 | 95 | $0.001786 | $0.000950 | $0.002736 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 1377 | 4 | $0.002754 | $0.000040 | $0.002794 | -$0.000058 |
| gpt-6.2-sol | toon | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 682 | 4 | $0.001364 | $0.000040 | $0.001404 | $0.001332 |
| gpt-6.2-sol | terset | structural-validation-width-mismatch | 1 | 1 | 100.00% | 20.65% to 100.00% | 548 | 4 | $0.001096 | $0.000040 | $0.001136 | $0.001600 |
| gpt-6.2-sol | json-compact | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 861 | 4 | $0.001722 | $0.000040 | $0.001762 | $0.000000 |
| gpt-6.2-sol | json-pretty | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 1336 | 4 | $0.002672 | $0.000040 | $0.002712 | -$0.000950 |
| gpt-6.2-sol | toon | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 656 | 4 | $0.001312 | $0.000040 | $0.001352 | $0.000410 |
| gpt-6.2-sol | terset | structural-validation-missing-fields | 1 | 1 | 100.00% | 20.65% to 100.00% | 526 | 25 | $0.001052 | $0.000250 | $0.001302 | $0.000460 |
