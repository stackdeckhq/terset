# Answer accuracy benchmark

The TOON suite's datasets and questions are adapted from the MIT-licensed benchmark at
https://github.com/toon-format/toon, commit
`22caca377f08d737789a2ca60ab02c425a3aa947`.
See [the frozen input record](data/README.md) and `LICENSE-THIRD-PARTY`.

Results are published as measured. Token counts alone do not establish answer
accuracy. Fake responses verify the harness and are not model measurements.

## Published results

`bench/results/` is ignored by git. Runs that the site and the READMEs quote are
copied unchanged into `bench/published/<date>/`, with the run's JSON file and
its Markdown report. The published real runs include both question sets and
the separate pilot for the 400-question run.

- [2026-11-19](published/2026-11-19), format 1.1. The earlier TOON suite
  runs are `accuracy-opus-2026-11-19` and `accuracy-sol-2026-11-19`, on
  Claude Opus 5.5 and GPT 6.1 Sol. The 2026-12-01 runs replace them on the
  site. The stress suite runs are `stress-opus-2026-11-19`,
  `stress-sol-2026-11-19` and `stress-haiku-2026-11-19`, 120 questions in four
  formats. Terset got 119, 118 and 113 of 120. Three calls failed, none of
  them Terset's: pretty JSON q235 on Opus, TOON q219 on Sol and compact JSON
  s096 on Sol. Each was asked again, and the second answer is the one scored.
  The failed attempts stay listed in their run files.
- [2026-11-26](published/2026-11-26), format 1.1. The real suite runs are
  `real-opus-2026-11-26` and `real-sol-2026-11-26`. Each covers 40 questions
  in three formats.
- [2026-11-28](published/2026-11-28), format 1.1. The 400-question runs are
  `real400-opus-2026-11-28` and `real400-sol-2026-11-28`. All 400 questions
  were frozen before any model call. The separate 24-question pilot ran first
  and changed no question. Its runs are `real400-pilot-opus-2026-11-28` and
  `real400-pilot-sol-2026-11-28`. Both sets used an output limit of 8,192 tokens
  per call. A time limit stopped the full Opus run once. It resumed with the
  same run ID and answered all 400 questions in each format. The interrupted
  compact JSON call for q367 stays in the budget ledger as a charge. The retry
  supplied the scored answer.
- [2026-11-28](published/2026-11-28), format 1.2. The weather runs are
  `real400-weather12-opus-2026-11-28` and `real400-weather12-sol-2026-11-28`.
  Each answers the same 200 weather questions as the full runs using Terset 1.2.
  Both used an 8,192-token output limit and completed without request failures.
- [2026-11-29](published/2026-11-29), formats 1.2 and 1.3. The mixed-rows
  runs are `mixed-rows-opus-2026-11-29` and `mixed-rows-sol-2026-11-29`, in
  compact JSON, TOON and Terset 1.2, and `mixed-rows-13-opus-2026-11-29` and
  `mixed-rows-13-sol-2026-11-29`, in Terset 1.3. Each answers the same 200
  questions on an invented deploy log, so the formats pair by question. All
  four used an 8,192-token output limit and completed without request failures.
- [2026-11-29](published/2026-11-29), format 1.5. Each run includes both
  models. `deploy-log-15-rules` answers the same mixed-rows questions in
  Terset with rules. `budgets-15-rules-8k` answers the budgets questions in
  compact JSON, TOON and Terset with rules. `budgets-15-norules-8k` answers
  those questions in Terset without rules. All three used an 8,192-token
  output limit and completed without request failures.
- [2026-11-30](published/2026-11-30), format 1.5. The weather runs are
  `real400-weather15-opus-2026-11-30` and `real400-weather15-sol-2026-11-30`.
  Each answers the same 200 weather questions as the 1.2 weather runs using
  Terset 1.5 with its rules. Both used an 8,192-token output limit and
  completed without request failures.
- [2026-12-01](published/2026-12-01), format 1.5. The TOON suite runs are
  `accuracy15-opus-2026-12-01` and `accuracy15-sol-2026-12-01`, 244 questions
  in four formats. Terset got 242 of 244 on Claude Opus 5.5 and 241 of 244 on
  GPT 6.2 Sol. Both completed without request failures.
- [2026-12-01](published/2026-12-01), the write profile. The model output
  run is `output3-2026-12-01`. Both models wrote the 60 round-three record
  sets as JSON, TOON and the write profile. It used an 8,192-token output
  limit and completed without request failures. See
  [Model output test](#model-output-test).
- [2026-12-02](published/2026-12-02), format 1.5. The read-back run is
  `readback-2026-12-02`, on `gpt-6.2-sol` only. The model read the 60
  round-four record sets as compact JSON, TOON and Terset, and wrote them
  back as JSON. It used an 8,192-token output limit and completed without
  request failures. See [Read-back test](#read-back-test).

`pnpm accuracy` rebuilds `apps/site/src/data/accuracy-results.json` from the
published runs, and updates the accuracy blocks in the READMEs. It takes one
run per model, and each run must hold only its model. No run is picked.
The earlier 2026-11-19 runs are listed for reference only. They must use an
earlier format on the same data.
Input tokens are as each model reported them, including Claude.
The runs must share data hashes, the upstream commit, the Terset format, the tokenizer, the
per-call output cap, the input reservation and the question set.
Each table row records its run date. Tests fail when the committed site file
or a README accuracy block drifts from the published runs, or when a run file in
`bench/published/` is left out.

The stress suite has its own published list and generated file,
`apps/site/src/data/accuracy-stress-results.json`. `pnpm accuracy` also builds
its README blocks. It records correct answers, totals and reported input
tokens overall and per group, with each run id and date. Each model shows one
run. Gaps of a few questions could be chance. The stress checks require the same suite, data hashes, generator source
and hash, seed, reference date, tokenizer, input reservation, per-call output
cap and encoder versions. Each run must hold only its listed model and the
frozen question set exactly once in every format. The checks hash the repository's
question, dataset and generator files. They re-score every answer against the
frozen question and take its group from the question's type. Stress input
tokens come from each model's report, including Claude.

`pnpm accuracy` also builds the 40-question and 400-question real data files,
the weather comparisons of format 1.1 with 1.2 and with 1.5, and the mixed-rows
comparison across formats 1.2, 1.3 and 1.5. It also builds the budgets
comparison, including offline token counts. `pnpm accuracy:budgets` rebuilds
only the budgets file.
The 400-question file lists the pilot runs for reference. Its scores, token
counts and paired comparisons use the full runs.

## Local use

Node 24 and the workspace dependencies are required. Plans and fake runs need
no provider credentials.

```sh
pnpm bench --dry-run
```

```sh
pnpm bench --fake --limit 2 --run-id fake-example
```

The plan lists questions per dataset, calls per model and format, and input
estimates and reserved input tokens with the existing `o200k_base` tokenizer. Estimates include shared
instructions and each format's primer, and exclude API framing. Dry runs make no calls, construct
no HTTP client, and write no results. `--limit N` takes up to N questions per
dataset by stable hashes of upstream question ids, then restores upstream order.
Every model and format gets the same subset.

`terset` uses the real package encoder and decoder. List tables carry row
counts. Eligible maps use keyed tables, and uniform nested objects use dotted
columns. Structural fixtures retain the original count and headers after
damage. The decoder rejects damaged text.

`--formats a,b,c` selects formats in that order. The default remains
`json-compact,json-pretty,toon,terset`.
`--datasets a,b` selects datasets by name. The default includes all datasets.
Both flags reject unknown names and duplicates. A saved run refuses a changed
selection. Comparisons use questions complete in every selected format.
Savings cells stay blank when compact JSON is absent.

New runs use Terset format 1.6 by default. Use `--terset-format 1.5` for
readers that cannot decode format 1.6 modifiers. You can also pin 1.4, 1.3, 1.2, 1.1
or 1.0. A saved run uses its recorded format.

`--terset-rules on|off` controls the Terset prompt primer. The default is `on`.

`--suite toon|stress|real|real-400|real-400-pilot|mixed-rows|budgets|health` selects frozen inputs. The default is `toon`. Dataset names
are validated within the selected suite. Results record the suite, input
hashes and source. TOON records the upstream commit. Stress, mixed-rows, budgets and health
record the generator path and hash, seed and reference date. Real records the generator
path and hash and both original file hashes. A saved run refuses a different
plan.

The [stress freeze record](data/stress/README.md) describes its 120 questions
across scale, deep nesting, messy data and damage detection. To plan it:

```sh
pnpm bench --suite stress --dry-run
```

Plans also list reserved dollars per model and in total. Input cost uses
`ceil(estimate × margin) + allowance` per call. Output cost reserves the full
`--per-call-max-output-tokens` cap for every call. The default is 8192 for
`real-400`, `real-400-pilot`, `mixed-rows` and `budgets`. Other suites default to 128. Supply the cap
intended for the measured run, for example 2048. Prices come from the selected
config. A reservation is a spending estimate, with the same limits described
under Budgets and resume.

Fake mode is the default. The CLI fake client returns the frozen expected
answer to exercise the scorer and storage. It is not a model measurement.
The exported fake client also accepts arbitrary recorded or incorrect answers.
Its optional third argument, `{ inputTokenOffset: 7 }`, simulates reported input
usage above the estimate. A negative offset simulates lower usage, floored at zero.

Files go to `bench/results/<run-id>.json` and `<run-id>.md`, ignored by Git.
JSON retains model, format, dataset, question id, expected value, raw answer,
correctness, and input/output tokens. Both files mark incomplete runs partial.
Summaries give correct/total, accuracy, Wilson 95% intervals, tokens and
API-equivalent input, output and total dollars per model/format and dataset.
Savings in dollars compare each format with compact JSON. Costs use reported
tokens at configured list prices, without discounts or cache-specific rates.
All summaries, accuracy and savings use only questions complete in every selected
format for that model. Each summary records `droppedIncompleteQuestions`;
the Markdown report states that count per model. Only started, incomplete
questions count as dropped. Raw completed rows and the budget ledger retain
every call, including rows excluded from comparisons.
Failed requests may have unreported charges. Intervals are descriptive because questions share
data and are not independent trials.

## Real suite

The real suite uses a USGS daily earthquake feed and a National Weather
Service gridpoint forecast. Each dataset contains the whole frozen document.
There are 20 questions per dataset. The [freeze record](data/real/README.md)
lists the sources, hashes and question rules.

```sh
pnpm bench --suite real --formats json-compact,toon,terset --dry-run --per-call-max-output-tokens 2048
```

`real-400` uses the same documents with 200 questions per file.
`real-400-pilot` has 12 separate questions per file. Both sets use an
8,192-token output limit. Pass `--per-call-max-output-tokens 8192` for HTTP runs.

```sh
pnpm bench --suite real-400-pilot --dry-run
pnpm bench --suite real-400 --dry-run
```

## Mixed rows suite

`mixed-rows` uses an invented deploy log with 88 deploy events, eight shift
changes, and four notes. The 200 questions ask for counts and ordered lists of
event IDs. Reports include paired accuracy when the run compares Terset with
other formats. See the [freeze record](data/mixed-rows/README.md).

```sh
pnpm bench --suite mixed-rows --formats json-compact,toon,terset --dry-run
```

## Budgets suite

`budgets` has six invented production budgets with categories, accounts and
lines. Each budget has 30 questions about fields, totals, counts, filters
and order. See the [freeze record](data/budgets/README.md) for the shapes
and question counts.

```sh
pnpm bench --suite budgets --formats json-compact,toon,terset --dry-run
```

## Health time-series suite

`health` has six invented wearable and health MCP tool payloads: 30-day and
90-day daily summaries, 30-day and 90-day HRV metric histories, and 30-day
and 90-day timestamped multi-source measurements. Each dataset has 20
questions about field lookups, counts, extremes, filtered lists, sums and
positions (120 questions total). See the [freeze record](data/health/README.md).

```sh
pnpm bench --suite health --formats json-compact,toon,terset --dry-run
```

## Model output test

Round three asks models to write 60 sets of invented records as JSON, TOON
and the package's write profile. Each arm gets the same sentences.
The [round-three freeze record](data/output-3/README.md) lists the prompts,
reader settings and win rule.

Run `output3-2026-12-01` used `claude-opus-5-5` and `gpt-6.2-sol`. Every arm
got all 60 tasks exactly right on both models. Output tokens:

| Model | JSON | TOON | Write profile |
| --- | ---: | ---: | ---: |
| `claude-opus-5-5` | 82,559 | 69,982 | 43,579 |
| `gpt-6.2-sol` | 57,547 | 49,281 | 30,784 |

The write profile used 47.2% fewer output tokens than JSON and 37.7% fewer
than TOON on `claude-opus-5-5`. On `gpt-6.2-sol` it used 46.5% and 37.5%
fewer. This is one run on synthetic records. Its run files are in
[`bench/published/2026-12-01/`](published/2026-12-01).
`pnpm accuracy` builds `apps/site/src/data/write-profile-results.json` from
them. The check scores every answer again against the frozen tasks and
compares the published report with the run. The site and the READMEs take
their figures from that file.

```sh
pnpm --dir bench output:freeze:3
pnpm --dir bench output --dry-run
pnpm --dir bench output --fake --run-id output-fake
```

The dry run uses sample prices and reserves 8192 output tokens per call.
The sample prices use the `gpt-6.1-sol` rate for `gpt-6.2-sol`. Supply
`--config FILE` to use other prices. The fake run checks the readers and
scorer with known answers and writes JSON and Markdown to `bench/results/`.

Use `--round 1` for the [original comparison](data/output/README.md), with
three arms and strict Terset decoding. Use `--round 2` for the
[four-arm comparison](data/output-2/README.md). Their tasks still regenerate
with `output:freeze` and `output:freeze:2`, respectively. Both generator
snapshots are archived for hash checks.

HTTP mode requires `--http`, `--config` and the four budget flags described
below. Set `--per-call-max-output-tokens 8192` and reuse the same
`--run-id` to resume. The report compares exact matches and reported output
tokens. It counts output-limit stops as failed answers.

## Read-back test

Round four of the output test asks one question: when a model reads
records and writes them back as JSON, do a missing key, empty text (`""`)
and `null` stay apart? The model reads 60 sets of invented records, 2,600
records in all, as compact JSON, TOON or Terset 1.5. Every arm gets the same
instruction, which names no format and says nothing about missing keys. A
fourth arm reads Terset with one more line: "For an absent field, omit the
key, do not emit an empty string." The
[round-four freeze record](data/output-4/README.md) lists the tasks, prompts
and scoring.

Run `readback-2026-12-02` used `gpt-6.2-sol`. Every arm wrote all 2,600
records back exactly. The tasks hold 1,952 missing keys, 1,211 empty texts
and 1,345 nulls. Wrong cells, by what the source held:

| Input | Records right | Missing key lost | `""` lost | `null` lost |
| --- | ---: | ---: | ---: | ---: |
| Compact JSON | 2,600 of 2,600 | 0 | 0 | 0 |
| TOON | 2,600 of 2,600 | 0 | 0 | 0 |
| Terset | 2,600 of 2,600 | 0 | 0 | 0 |
| Terset with the extra line | 2,600 of 2,600 | 0 | 0 | 0 |

No blank Terset cell came back as `""` or as `null`, with or without the
extra line. This is one run, on one model, on synthetic flat records. It
does not show what other models do, or what happens with nested records.
Its run files are in [`bench/published/2026-12-02/`](published/2026-12-02).
`pnpm accuracy` builds `apps/site/src/data/read-back-results.json` from
them. The check scores every answer again against the frozen tasks and
compares the published report with the run. No page shows this file yet.

```sh
pnpm --dir bench output:freeze:4
pnpm --dir bench output --round 4 --dry-run
pnpm --dir bench output --round 4 --fake --run-id read-back-fake
```

Round four accepts `gpt-6.2-sol` only.

## HTTP client

Supported APIs: Anthropic Messages and OpenAI Chat Completions. A JSON config
contains only model settings, never credentials:

```json
{
  "inputReservation": { "margin": 1.25, "allowance": 64 },
  "models": [{
    "id": "replace-with-model-id",
    "api": "openai",
    "temperature": "zero",
    "outputTokenParameter": "max_completion_tokens",
    "price": {
      "inputPerMillion": 2,
      "outputPerMillion": 10,
      "sourceUrl": "https://example.invalid/replace-with-price-source",
      "dateRead": "2026-11-12"
    }
  }]
}
```

`api` is `openai` or `anthropic`. Temperature defaults to zero; set it to
`omit` when a model rejects it. Chat Completions defaults to
`max_completion_tokens`; use `max_tokens` where required. Messages always uses
`max_tokens`. There are no automatic parameter retries.

Every model requires input/output dollars per million tokens, a source URL
and its read date. Missing prices refuse the run before any call. Rates live
only in config, never in source. `models.sample.json` records the supplied
rates dated 2026-11-12. Check them before use. Default fake runs use the
fixture price in `fixtures/fake-model.json`; their dollars are synthetic.

Load `TERSET_BENCH_BASE_URL` and `TERSET_BENCH_API_KEY` through your approved
credential route. The base is an HTTPS root without `/v1`, query parameters,
or embedded credentials. Plain HTTP is accepted only for a server on this
machine (`127.0.0.1`, `localhost` or `[::1]`). The client appends `/v1/messages` or
`/v1/chat/completions`. Models in a run share the base and credential.
Redirects are refused. Requests time out after 10 minutes. Raw transport
errors and provider response bodies are withheld. Text and usage are validated;
missing usage is an error. Tests use fake fetch only.

HTTP mode requires config and all four explicit budget flags:

```sh
pnpm bench --http --config bench/models.local.json --run-id measured-example --limit 2 --max-calls 84 --max-input-tokens 2000000 --max-output-tokens 10752 --per-call-max-output-tokens 128
```

This command makes real calls. It is not part of the tests or dry run.

## Budgets and resume

Calls run sequentially, ordered by question, then model and format. Before
starting a question, the guard checks that all its unfinished calls fit the
whole-run call count, input reservations and per-call output reservations.
The API receives that output cap. A reservation that exceeds any limit stops
the run before the question. Budget stops retain the same questions for every
format and model. Request failures can interrupt a question; explicit resume
finishes its remaining calls first when the retained budgets permit. Zero limits permit zero calls.

Fake and HTTP calls reserve `ceil(estimated input × margin) + allowance`
input tokens. Run config sets `inputReservation.margin` (default 1.25, at least
1) and `inputReservation.allowance` (default 64 tokens). The dry run shows both
the plain estimate and the reservation per format. Output reservations equal
the per-call output cap sent to the provider.

After each successful call, reported input and output replace both reservations
in the ledger, even when reported usage is lower. Anthropic requests mark the
data block for caching. Rows include cache creation and read counts when the
API reports them. The total input count includes both. Counts above the local estimate are normal because API framing
and provider tokenizers differ. Input above the reservation adds a warning to
the run's `.log` file and increments the warning count in its report.

Before every call, the guard checks recorded spend plus that call's reservation.
It also checks all remaining calls of a question before starting or resuming it.
A provider can report usage above the reservation, so these caps are planning
limits rather than guaranteed spending limits. The worst overrun is bounded by
one call. The next call checks the real spend and stops if its reservation no
longer fits. Output limits also depend on the API honoring its cap.

Rerun the same id to skip recorded rows and retain budget usage. Raise whole-run
limits to continue a budget stop. Changes to questions, prompts, models, mode
or per-call cap are refused. JSON saves atomically after each response. A lock
refuses concurrent writers with the same id.

Reservations save before a request. Failed or interrupted requests may have
been billed, so those reservations remain charged. A failure is recorded with
its task identity and reserved tokens, then the run stops without automatic
retries. Null completion content is a failure, with one exception: a model
that spends its whole output cap and returns no text (`finish_reason` of
`length`) gave an empty answer, which is recorded and scored wrong. Explicitly rerun the same id
to retry the failed call and skip completed calls. All recorded calls and
reservations count toward the same caps, including every failed attempt.
A killed process can leave a lock file; remove it only after
proving the process has stopped. No key or environment dump is written.

## Method and upstream differences

Frozen data, question wording, ids, answer types and options come from upstream
without edits. Expected answers q233 and q234 are corrected to the frozen field
order. See `data/README.md` for reproduction and
hashes. Faker is not a workspace dependency. Both TOON encoders are 4.4.0:
the site's package and upstream's source. With defaults they produce
identical text for all 13 frozen datasets.
JSON is compact or indented with two spaces. Terset uses the workspace encoder.

Some checked-in upstream result answers differ from the current pinned
generator output. This harness preserves that generator output. It does not
claim that its inputs equal the older published run. Matching recorded answers
are used as scorer regressions alongside formatting variants.

The user prompt keeps upstream's shared wording and answer requirements.
Each JSON format and TOON receive their upstream primer, copied verbatim.
Terset receives `rulesFor(text)`, fitted to the valid encoded data before any
structural damage. Since 2026-11-17, `rulesFor` returns only the sentences
that text uses. All other instructions are identical
across formats, with a common fence and a format-name line. Each format's
primer tokens count toward its input tokens in plans and reports.

Structural fixtures encode valid data first, then apply the upstream row/field
damage while retaining table headers. JSON retains valid syntax. Some missing
or extra rows cannot be detected from JSON alone; upstream's expected validity
answers remain unchanged. Round-trip tests apply before intentional corruption.

Scoring ports upstream's deterministic normalizer. Numbers extract the first
numeric token and accept grouping, currency, percentages, tolerance and decimal
rounding. Booleans accept yes/no equivalents. Dates keep a leading ISO date
as written. Other dates use the calendar date in the answer's own zone when
the parser can read it. The scorer uses UTC when no zone is given or the
written calendar date cannot be recovered.
Strings trim quotes/fences and ignore case unless overridden. Comma-separated
lists either preserve or ignore order; empty items are dropped as upstream does.
There is no model judge or question type needing a replacement judge.

The benchmark is not part of either published package, and their file lists
do not include it. Root type checking, lint and tests include this code.
