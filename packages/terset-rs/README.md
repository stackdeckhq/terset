<p align="center">
  <img src="https://terset.dev/brand/terset-mark.svg" alt="Terset" width="64" height="64">
</p>

<h1 align="center">Terset (Rust)</h1>

<p align="center">The official Rust crate for Terset.</p>

<p align="center">A compact text format for JSON records in LLM prompts. Same data, fewer input tokens.</p>

<p align="center">
  <img src="https://img.shields.io/crates/v/terset" alt="crates.io version">
  <img src="https://img.shields.io/docsrs/terset" alt="docs.rs">
  <img src="https://img.shields.io/crates/l/terset" alt="license MIT">
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen" alt="zero dependencies">
</p>

<p align="center"><a href="https://terset.dev">terset.dev</a> · <a href="https://terset.dev/docs">Docs</a> · <a href="https://terset.dev/try">Try it with your JSON</a></p>

## Highlights

- **Format 1.7 default, reading 1.0 through 1.7.** Writes Format 1.7 by default (inline framing, ISO-8601 digit packing, `@dict` substitution, majority-only defaults, token-aware candidate selection, plus all 1.6 compact columns, child tables, break rows and paths) and decodes canonical text from every version (`1.0` through `1.7`).
- **Zero runtime dependencies.** Default features use only the Rust standard library. Enable the optional `serde` feature for `serde_json::Value` and `Serialize`/`Deserialize` helpers.
- **Exact key order and binary64 parity.** `JsonObject` preserves ECMAScript own-key order (array indices `0..=4294967294` first, then insertion order). `JsonString` handles valid UTF-8 with zero overhead and preserves lone UTF-16 surrogates losslessly.
- **100% byte-for-byte parity.** Passes every shared conformance suite (`1.0` through `1.7`, write-profile and `conformance/log`) and matches `@stackdeck/terset` (JavaScript) and `terset` (Python) byte for byte across real datasets and seeded fuzz tests.
- **Terset Log and streaming rows.** Includes `create_log`, `append_log`, `slice_log`, `read_log`, `log_rules_for`, `format_log_row`, and lazy `encode_rows_stream` for append-only prompt-cached logs.
- **Write Profile v1 and v2.** Includes `write_prompt`, `read_rows`, and streaming `iter_rows` for structured LLM output.

## Install

Zero-dependency core:

```toml
[dependencies]
terset = "0.11"
```

With `serde_json::Value` and `Serialize`/`Deserialize` support:

```toml
[dependencies]
terset = { version = "0.11", features = ["serde"] }
```

## Quick start

```rust
use terset::{decode, encode, rules_for, JsonValue};

fn main() -> Result<(), terset::Error> {
    let input = JsonValue::parse_json(
        r#"{"team":"core","users":[{"id":"u1","name":"Ada","role":"admin"},{"id":"u2","name":"Ben","role":"ops"}]}"#,
    )?;

    let text = encode(&input)?;
    let rules = rules_for(&text)?;
    let decoded = decode(&text)?;

    assert_eq!(decoded, input);
    println!("{rules}\n{text}");
    Ok(())
}
```

### Choosing an encoding profile

`EncodeProfile::Compact` is the default. Try `EncodeProfile::Readable` when your
model struggles with compressed tables. It keeps repeated values explicit and can
use more tokens. Compare both on your own questions. Profiles follow that goal
across releases. Use `with_format` to pin a wire version.

```rust
use terset::{encode_with, EncodeOptions, EncodeProfile, JsonValue};

let input = JsonValue::parse_json(r#"[{"name":"Ada"},{"name":"Ben"}]"#)?;
let text = encode_with(&input, EncodeOptions::with_profile(EncodeProfile::Readable))?;
```

### Pinning an earlier format version

```rust
use terset::{encode_with, EncodeOptions, FormatVersion, JsonValue};

let input = JsonValue::parse_json(r#"[{"id":"1","a":1},{"id":"2","a":1},{"id":"3","a":1}]"#)?;
let v16 = encode_with(&input, EncodeOptions::with_format(FormatVersion::V1_6))?;
```

### Using the optional `serde` feature

```rust
#[cfg(feature = "serde")]
{
    use terset::{decode_serde, encode_serde, EncodeOptions};

    let input = serde_json::json!([
        {"id": "u1", "role": "admin", "score": 10},
        {"id": "u2", "role": "admin", "score": 20},
        {"id": "u3", "role": "admin", "score": 30}
    ]);
    let encoded = encode_serde(&input, EncodeOptions::default())?;
    let decoded = decode_serde(&encoded)?;
    assert_eq!(decoded, input);
}
```

## Cached prompts and growing logs

Cache `static_rules(EncodeOptions::default())` once for default data. For readable tables, use `static_rules(EncodeOptions::with_profile(EncodeProfile::Readable))`. Match the options passed to `encode_with` and send only the data each turn.

`append_log` revalidates the full log on every call. Use it for small or untrusted files. For a trusted growing session, call `read_log` once on load. Keep its columns and options. Appending takes O(1) time relative to prior rows. `format_log_row` omits the newline, so use `writeln!` on a file opened for append.

```rust
use std::io::Write;
use terset::{format_log_row, read_log};

let log = read_log(&text)?;
for row in turns {
    writeln!(file, "{}", format_log_row(&log.columns, &row, Some(&log.options))?)?;
}
```

## Write profile (v1, v2, and streaming)

Use the write profile when your code defines the columns and a language model writes the rows.

Rows from `iter_rows` are provisional until EOF confirms the end marker and any closing code fence. Stage rows locally and validate application fields before committing. On truncation, `?` returns an `Error` with `ErrorKind::WriteProfile` and drops the staged rows.

```rust
use terset::{iter_rows, read_rows, write_prompt, WriteColumn, WriteColumnType, WriteDefault, WriteOptions};

let cols = [
    WriteColumn::new("id", WriteColumnType::String).with_prefix("ORD-"),
    WriteColumn::new("status", WriteColumnType::String)
        .with_default(WriteDefault::String("open".to_owned())),
    WriteColumn::new("active", WriteColumnType::Boolean),
];

// Compact v2 mode (trims trailing tabs, accepts 1/0 booleans, uses --- end line)
let opts = WriteOptions::compact();
let prompt = write_prompt(&cols, Some(&opts))?;

// Batch parse
let rows = read_rows("100\t\t1\n101\tclosed\t0\n---", &cols, Some(&opts))?;
assert_eq!(rows.len(), 2);

// Incremental streaming parse from LLM token chunks
let chunks = ["100\t\t", "1\n101\tclosed\t0\n", "---"];
let staged: Vec<_> = iter_rows(chunks, &cols, Some(&opts))?
    .collect::<Result<Vec<_>, _>>()?;
assert_eq!(staged, rows);
validate_fields(&staged)?;
commit(staged)?;
```

## Throughput benchmark

Measured on Apple Silicon (`cargo run --release --example bench`, default format encode and strict canonical decode). Times depend on the machine and its load, so compare the ratios:

| Dataset | JSON bytes | Terset 1.7 bytes | Rust enc (ms) | JS enc (ms) | Py enc (ms) | Rust dec (ms) | JS dec (ms) | Py dec (ms) | serde_json ser/de (ms) | Rust vs JS enc | Rust vs Py enc |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11-case suite | 118,257 | 52,705 | 11.8 | 37.1 | 292.2 | 13.2 | 45.4 | 340.6 | 0.11 / 0.49 | 3.1x | 24.7x |
| NWS Weather (LWX) | 75,164 | 18,575 | 19.0 | 45.1 | 353.6 | 20.4 | 47.1 | 354.6 | 0.07 / 0.25 | 2.4x | 18.6x |
| USGS Earthquakes | 157,389 | 50,809 | 32.4 | 80.3 | 618.1 | 30.5 | 78.5 | 623.2 | 0.15 / 0.60 | 2.5x | 19.1x |

Note: Terset decode runs full canonical validation (including re-encoding verification) on every call, whereas `serde_json` performs raw JSON parsing only.

## Benchmarks and agents

<!-- docs:rust-benchmarks -->
On 244 questions and seven models, Terset 1.7 used 46.2% fewer input tokens than compact JSON.

With Terset instead of compact JSON, Sol got 1 more answer right, Helium got 2 more and Haiku got 4 more. Opus got 1 fewer answer right, Sonnet got 4 fewer, Terra got 10 fewer and Luna got 14 fewer.

Data sets where Terset scored lower than compact JSON: Sol (-1 on event logs); Helium (-1 on GitHub repos); Opus (-2 on event logs, -2 on keyed objects, -1 on analytics); Sonnet (-4 on nested orders, -3 on event logs, -1 on nested config, -1 on the missing fields structure check); Haiku (-5 on nested groups, -3 on event logs, -1 on nested orders); Terra (-7 on GitHub repos, -5 on event logs, -1 on flat tables); Luna (-9 on event logs, -7 on nested orders, -3 on flat tables, -1 on analytics, -1 on the control structure check).

The 95% accuracy ranges of all four formats overlap on six of seven models (Sol, Helium, Opus, Sonnet, Terra and Luna) and do not all overlap on one (Haiku). That does not prove the formats are equally accurate.

The comparison shows one complete four-format run per model. Scores can vary between runs. Run dates: 2026-12-09 and 2026-12-20. Reasoning effort: Sol low, Helium low, Opus medium, Sonnet medium, Haiku medium, Terra low and Luna low. Seven paired tests. None stays below 0.05 after Holm adjustment.

Earlier Terset 1.7 runs at low reasoning effort on Claude Opus 5.5, Claude Sonnet 5.5 and Claude Haiku 5.5 stay archived: [accuracy17-opus-2026-12-20](https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-12-20/accuracy17-opus-2026-12-20.md), [accuracy17-sonnet-2026-12-20](https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-12-20/accuracy17-sonnet-2026-12-20.md) and [accuracy17-haiku-2026-12-20](https://github.com/stackdeckhq/terset/blob/main/bench/published/2026-12-20/accuracy17-haiku-2026-12-20.md).

Some models included working before their answer. The benchmark page also shows how scores change when the same final-line check is applied to every format.

Every number here uses Terset 1.7. Older runs in earlier formats stay in [bench/published/](https://github.com/stackdeckhq/terset/tree/main/bench/published).

- **Full token counts and answer accuracy:** [terset.dev/benchmark](https://terset.dev/benchmark)
- **Format spec and API docs:** [terset.dev/format](https://terset.dev/format) and [docs.rs/terset](https://docs.rs/terset)
- **Agent skill:** This crate ships `SKILL.md` at the crate root (`terset/SKILL.md`), synced with [terset.dev/skill/SKILL.md](https://terset.dev/skill/SKILL.md) and [terset.dev/agents](https://terset.dev/agents).
<!-- /docs:rust-benchmarks -->

## Verification

Run the full conformance, write-profile, cross-language parity, and clippy checks:

```sh
cargo fmt -- --check
cargo clippy --all-targets --no-default-features -- -D warnings
cargo clippy --all-targets --all-features -- -D warnings
cargo test --no-default-features
cargo test --all-features
```

## License

MIT. See [LICENSE](./LICENSE).
