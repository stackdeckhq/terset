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

<p align="center"><a href="https://terset.dev">terset.dev</a> · <a href="https://terset.dev/docs">Docs</a> · <a href="https://terset.dev/#b2">Try it with your JSON</a></p>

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
terset = "0.10"
```

With `serde_json::Value` and `Serialize`/`Deserialize` support:

```toml
[dependencies]
terset = { version = "0.10", features = ["serde"] }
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

### Pinning an earlier format version

```rust
use terset::{encode_with, EncodeOptions, FormatVersion, JsonValue};

let input = JsonValue::parse_json(r#"[{"id":"1","a":1},{"id":"2","a":1},{"id":"3","a":1}]"#)?;
let v15 = encode_with(&input, EncodeOptions::with_format(FormatVersion::V1_5))?;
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

## Write profile (v1, v2, and streaming)

Use the write profile when your code defines the columns and a language model writes the rows.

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
let streamed: Vec<_> = iter_rows(chunks, &cols, Some(&opts))?
    .collect::<Result<Vec<_>, _>>()?;
assert_eq!(streamed, rows);
```

## Throughput benchmark

Measured on Apple Silicon (`cargo run --release --example bench`, default format encode and strict canonical decode). Times depend on the machine and its load, so compare the ratios:

| Dataset | JSON bytes | Terset bytes | Rust enc (ms) | JS enc (ms) | Py enc (ms) | Rust dec (ms) | JS dec (ms) | Py dec (ms) | serde_json ser/de (ms) | Rust vs JS enc | Rust vs Py enc |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11-case suite | 118,257 | 52,705 | 27.8 | 84.5 | 382.8 | 27.8 | 63.5 | 375.6 | 0.16 / 0.81 | 3.0x | 13.8x |
| NWS Weather (LWX) | 75,164 | 18,575 | 20.4 | 38.9 | 387.1 | 20.5 | 39.7 | 498.8 | 0.07 / 0.26 | 1.9x | 19.0x |
| USGS Earthquakes | 157,389 | 50,809 | 36.2 | 98.6 | 670.3 | 45.7 | 85.8 | 749.7 | 0.17 / 0.73 | 2.7x | 18.5x |

Note: Terset decode runs full canonical validation (including re-encoding verification) on every call, whereas `serde_json` performs raw JSON parsing only.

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
