# Health time-series freeze

Six synthetic wearable and health MCP tool payloads, frozen before any model
call. All records are invented; no personal or real health data is used.

| Dataset | Tool shape | Rows | Window | Shape |
| --- | --- | ---: | --- | --- |
| `health-daily-30d` | `read_health_data` | 30 | 30 days | Daily summaries with sparse HRV, sleep, and notes |
| `health-daily-90d` | `read_health_data` | 90 | 90 days | Daily summaries with sparse HRV, sleep, and notes |
| `health-metric-30d` | `get_metric_history` | 30 | 30 days | HRV series with summary and data-health metadata |
| `health-metric-90d` | `get_metric_history` | 81 | 90 days | HRV series with summary, missing days, and metadata |
| `health-measurements-30d` | `read_measurements` | 156 | 30 days | Timestamped multi-source wearable and scale readings |
| `health-measurements-90d` | `read_measurements` | 471 | 90 days | Timestamped multi-source wearable and scale readings |

The generator uses Mulberry32 with seed `20261204` and records reference date
`2026-12-04T00:00:00.000Z`. It computes all 120 answers (20 per dataset) from
the generated payloads. Every extreme question has a unique match, and every
filtered list preserves document order.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `bench/src/health/generate.ts` | 21365 | 7de0f6d57800f4874f9693a4c62bb767e521c479ce6d95d6eac6b7efcdd50862 |
| `datasets.json` | 224101 | 7a6be9a2a5b224c35b773a5dbf6ff178070fbf0be5298da7e5aa0765355e07b5 |
| `questions.json` | 27658 | 65bfda54cd3edeb03d7bb912c4ff0b1eac9ce68f5a7b1762d76802620eb5b64d |

Regenerate both JSON files from the repository root.

```sh
pnpm --dir bench health:freeze
```
