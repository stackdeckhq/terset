use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};

use serde_json::{json, Value};
use terset::{decode, encode, encode_with, rules_for, EncodeOptions, FormatVersion, JsonValue};

const WORDS: [&str; 8] = [
    "alpha", "beta", "gamma", "delta", "omega", "sigma", "kappa", "theta",
];
const INLINE_RULE: &str =
    "Unquoted words in {} and [] are strings; true, false, null and numbers keep their types.";

fn input(value: Value) -> JsonValue {
    JsonValue::parse_json(&value.to_string()).unwrap()
}

fn enc17(value: &JsonValue) -> String {
    encode_with(value, EncodeOptions::with_format(FormatVersion::V1_7)).unwrap()
}

fn round_trip(value: &JsonValue) -> (String, String) {
    let text = enc17(value);
    assert_eq!(
        decode(&text).unwrap().to_compact_json(),
        value.to_compact_json(),
        "{text}"
    );
    let rules = rules_for(&text).unwrap();
    (text, rules)
}

fn reject(text: &str) {
    assert!(decode(text).is_err(), "{text}");
    assert!(rules_for(text).is_err(), "{text}");
}

#[test]
fn inline_root_array_uses_the_opt_in_format() {
    let words: Vec<String> = (0..100).map(|i| format!("w{i}")).collect();
    let value = JsonValue::Array(words.iter().cloned().map(JsonValue::from).collect());
    let format = "1.7".parse::<FormatVersion>().unwrap();
    let text = encode_with(&value, EncodeOptions::with_format(format)).unwrap();
    assert_eq!(text, format!("[{}]", words.join(",")));
    assert_eq!(decode(&text).unwrap(), value);
    assert!(rules_for(&text).unwrap().contains("Unquoted words"));
}

#[test]
fn writes_format_1_7_as_the_default() {
    let rows = input(json!([{"a": 1, "b": "x"}, {"a": 2, "b": "y"}]));
    assert_eq!(FormatVersion::default().as_str(), "1.7");
    assert_eq!(FormatVersion::V1_6.as_str(), "1.6");
    assert!("1.8".parse::<FormatVersion>().is_err());
    assert_eq!(
        encode(&rows).unwrap(),
        encode_with(&rows, EncodeOptions::with_format(FormatVersion::V1_7)).unwrap()
    );
    round_trip(&rows);
}

#[test]
fn writes_inline_framing_for_nested_values() {
    let value = input(json!({"app": {
        "server": {"host": "0.0.0.0", "port": 8080, "tags": ["alpha", "beta"]},
        "zones": {"east": WORDS, "west": WORDS[2..], "main": {"mode": "fast", "tier": "gold"}}
    }}));
    let (text, rules) = round_trip(&value);
    assert!(
        text.contains("{host:0.0.0.0,port:8080,tags:[alpha,beta]}"),
        "{text}"
    );
    assert!(rules.contains(INLINE_RULE), "{rules}");
}

#[test]
fn keeps_json_when_inline_does_not_pay_for_its_rule() {
    let (text, rules) = round_trip(&input(json!({"app": {"port": 8080, "on": true}})));
    assert_eq!(text, r#"app: {"port":8080,"on":true}"#);
    assert!(!rules.contains(INLINE_RULE));
}

fn mixed_root() -> JsonValue {
    let mut values = json!([
        89, "alpha", true, null, 2.5, "true", "01", "null", "a,b", "a:b", "", [], {},
        {"": 1, "x y": "p q"}, " pad", "{x}", "[y]", "-0", "1e5", "Infinity", "say \"hi\""
    ]);
    values
        .as_array_mut()
        .unwrap()
        .extend((0..100).map(|i| Value::from(format!("w{i}"))));
    input(values)
}

#[test]
fn keeps_scalar_lookalikes_quoted_in_inline_arrays() {
    let (text, _) = round_trip(&mixed_root());
    assert!(
        text.starts_with(r#"[89,alpha,true,null,2.5,"true","01","null","a,b","a:b","",[],{}"#),
        "{text}"
    );
}

#[test]
fn preserves_special_keys_control_characters_and_lone_surrogates() {
    let value = JsonValue::parse_json(
        r#"{"__proto__":{"constructor":"x","prototype":["y","z"]},"t":["a\tb","c\nd","e\rf","\ud800","g"]}"#,
    ).unwrap();
    let (text, _) = round_trip(&value);
    assert!(decode(&text)
        .unwrap()
        .as_object()
        .unwrap()
        .get("__proto__")
        .is_some());
    assert!(text.contains(r"\ud800"));
}

#[test]
fn rejects_noncanonical_inline_text() {
    let pad: Vec<String> = (0..100).map(|i| format!("w{i}")).collect();
    let (text, _) = round_trip(&input(json!({"a": {
        "b": ["x", "y"], "c": 1, "d": WORDS, "e": {"f": "fast", "g": "gold", "h": pad}
    }})));
    for (from, to) in [
        ("[x,y]", r#"["x",y]"#),
        ("c:1", "c:1.0"),
        ("c:1", "c:01"),
        ("{b:", "{ b:"),
        ("[x,y]", "[x,y,]"),
        ("c:1,", "c:1,c:2,"),
        ("f:fast", r#"f:"fast""#),
    ] {
        let bad = text.replacen(from, to, 1);
        assert_ne!(bad, text);
        reject(&bad);
    }
}

#[test]
fn rejects_inline_depth_beyond_500() {
    let text = format!("a: {}x{}", "[".repeat(600), "]".repeat(600));
    reject(&text);
}

fn stamp(i: usize, tail: &str) -> String {
    format!(
        "2026-0{}-{}T{}:{}:{}{tail}",
        1 + i % 9,
        10 + i * 7 % 18,
        10 + i % 13,
        10 + i * 11 % 49,
        10 + i * 5 % 49
    )
}

fn iso_rows(stamps: impl Iterator<Item = String>) -> JsonValue {
    input(Value::Array(
        stamps
            .enumerate()
            .map(|(i, at)| json!({"id": i * 7 + 3, "name": format!("n{}", i * 13 % 17), "at": at}))
            .collect(),
    ))
}

#[test]
fn packs_utc_millisecond_cells() {
    let rows = iso_rows((0..12).map(|i| stamp(i, &format!(".{}Z", 100 + i * 37))));
    let (text, rules) = round_trip(&rows);
    assert!(text.contains("at@2026-0#-##T##:##:##.###Z"), "{text}");
    assert!(rules.contains("col@mask fills each # in mask"));
}

fn offset_rows() -> JsonValue {
    iso_rows((0..10).map(|i| stamp(i, &format!(".{}+05:30", 123456 + i))))
}

#[test]
fn handles_offsets_long_fractions_date_only_and_absent_cells() {
    let (text, _) = round_trip(&offset_rows());
    assert!(text.contains("at@"), "{text}");
    round_trip(&iso_rows(
        (0..10).map(|i| format!("20{}-0{}-1{i}", 10 + i, 1 + i % 9)),
    ));
    let sparse = input(Value::Array(
        (0..10)
            .map(|i| {
                if i % 3 == 0 {
                    json!({"id": i, "n": format!("q{i}")})
                } else {
                    json!({"id": i, "n": format!("q{i}"), "at": stamp(i, "-08:00")})
                }
            })
            .collect(),
    ));
    round_trip(&sparse);
}

#[test]
fn rejects_packed_cells_with_the_wrong_digit_count() {
    let (text, _) = round_trip(&iso_rows((0..12).map(|i| stamp(i, "Z"))));
    let mut lines: Vec<_> = text.split('\n').map(str::to_owned).collect();
    assert!(lines[1].contains("at@"), "{text}");
    lines[2].push('0');
    reject(&lines.join("\n"));
    reject(&text.replacen("at@2026", "at@zz26", 1));
}

fn dictionary_paths(markers: bool) -> JsonValue {
    let roots = [
        "packages/dashboard-widgets",
        "services/authentication-gateway",
        "libraries/observability-tracing",
    ];
    let mut rows: Vec<_> = (0..40)
        .map(|i| {
            let kind = if i % 2 == 0 { "handlers" } else { "components" };
            json!({
                "path": format!("{}/src/{kind}/file{}.ts", roots[i % 3], i * 7 % 40),
                "owner": format!("{} maintainers", roots[(i + 1) % 3]),
                "size": i * 131 % 977
            })
        })
        .collect();
    if markers {
        rows.push(json!({"path": "^0 and ^^ and @dict", "owner": "x^y", "size": 1}));
    }
    input(Value::Array(rows))
}

#[test]
fn substitutes_repeated_segments_and_escapes_literal_markers() {
    let (text, rules) = round_trip(&dictionary_paths(true));
    assert!(text.starts_with("@dict "), "{text}");
    assert!(text.contains("^^0 and ^^^^ and @dict"), "{text}");
    assert!(rules.contains("^0 to ^z"));
}

#[test]
fn rejects_invalid_dictionary_indices_and_unescaped_markers() {
    let (text, _) = round_trip(&dictionary_paths(false));
    for replacement in ["^z", "^", "^0^"] {
        let bad = text.replacen("^0", replacement, 1);
        assert_ne!(bad, text);
        reject(&bad);
    }
}

#[test]
fn checks_dictionary_term_limits_in_utf16_units_before_expansion() {
    for (term, expected) in [
        ("a".repeat(257), "Invalid dictionary entry."),
        ("𐐀".repeat(128) + "x", "Invalid dictionary entry."),
        ("𐐀".repeat(128), "Invalid dictionary reference."),
    ] {
        let text = format!("@dict {}\nx: ^z", json!([term]));
        assert_eq!(decode(&text).unwrap_err().message(), expected);
        assert_eq!(rules_for(&text).unwrap_err().message(), expected);
    }
    let lone = format!("@dict [\"{}\"]\nx: ^z", r"\ud800".repeat(257));
    assert_eq!(
        decode(&lone).unwrap_err().message(),
        "Invalid dictionary entry."
    );
}

#[test]
fn keeps_minority_defaults_explicit() {
    let rows = input(Value::Array(
        (0..20)
            .map(|i| {
                json!({
                    "id": i, "name": format!("repo{}x", i * 7 % 20),
                    "branch": if i % 2 == 0 { "main".to_owned() } else { format!("b{i}") }
                })
            })
            .collect(),
    ));
    let (text, _) = round_trip(&rows);
    assert!(!text.contains("branch=main"), "{text}");
}

#[test]
fn uses_majority_defaults_and_explains_blank_cells() {
    let rows = input(Value::Array(
        (0..20)
            .map(|i| {
                let mut row = json!({
                    "id": format!("u{}k", i * 7 % 20),
                    "status": if i % 7 == 0 { format!("s{i}") } else { "active".to_owned() }
                });
                if i % 4 != 0 {
                    row["note"] = json!(format!("n{i}"));
                }
                row
            })
            .collect(),
    ));
    let (text, rules) = round_trip(&rows);
    assert!(text.contains("status=active"), "{text}");
    assert!(rules.to_ascii_lowercase().contains("blank"), "{rules}");
}

fn mixed_rules_rows() -> JsonValue {
    input(Value::Array(
        (0..25)
            .map(|i| {
                let mut row = json!({
                    "n": i * i % 347,
                    "at": stamp(i, "Z"),
                    "status": if i % 7 == 0 { format!("s{i}") } else { "active".to_owned() },
                    "note": if i % 3 == 0 { Value::Null } else { json!(format!("n{i}")) },
                    "one": format!("long_shared_affix_after_{}", i * i % 113),
                    "mid": format!(
                        "{}{i}/constant_path_segment/{}{}",
                        if i % 2 == 0 { "c" } else { "b" },
                        i * i % 71,
                        if i % 3 == 0 { "x" } else { "z" },
                    )
                });
                if i % 3 == 0 {
                    row.as_object_mut().unwrap().shift_remove("note");
                }
                row
            })
            .collect(),
    ))
}

#[test]
fn fits_format_1_7_rules_for_absent_cells_defaults_and_both_template_kinds() {
    let (text, rules) = round_trip(&mixed_rules_rows());
    assert!(text.contains("at@"), "{text}");
    assert_eq!(
        rules,
        concat!(
            "Tables use tab-separated headers and rows. ",
            "Blank cells mean absent, except under col=v, where they mean v. ",
            "col~p*s writes each cell as p+cell+s. ",
            "col~p*m*s splits a cell at | and writes p+left+m+right+s. ",
            "col@mask fills each # in mask with the cell's next digit."
        )
    );
}

#[test]
fn explains_dotted_headers_as_nested_fields() {
    let rows = input(Value::Array((0..12).map(|i| json!({
        "id": i * 3 + 1,
        "user": {"name": format!("u{}", i * 5 % 7), "age": 20 + i * 7 % 11},
        "at": format!("2026-0{}-1{}T1{}:2{}:3{}Z", 1 + i % 9, i % 10, i % 10, i * 3 % 10, i * 7 % 10)
    })).collect()));
    let (text, rules) = round_trip(&rows);
    assert!(text.contains("at@"), "{text}");
    assert!(rules.contains("nested field b inside"), "{rules}");
}

#[test]
fn compact_small_config_keeps_its_byte_savings() {
    let config = input(json!({
        "environment": "staging", "version": "1.5.4",
        "database": {"host": "db.internal", "port": 5432, "pool": {"min": 2, "max": 14}},
        "flags": ["a", "b"]
    }));
    let (text, rules) = round_trip(&config);
    assert!(text.len() + rules.len() < config.to_compact_json().len() + 40);
}

fn orders() -> Value {
    Value::Array((0..4).map(|i| json!({
        "order": format!("o{}", i * 11 % 31),
        "items": (0..5).map(|j| json!({
            "index": i * 2 + j,
            "fulfillment_method_for_current_order": if (i+j) % 3 == 0 { "main".to_owned() } else { format!("u{}", i * 25 + j) },
            "customer_identifier_for_shipping": format!("b{}", (i * 15 + j * j) % 51)
        })).collect::<Vec<_>>()
    })).collect())
}

#[test]
fn keeps_minority_defaults_out_of_child_table_headers() {
    for value in [orders(), json!({"orders": orders()})] {
        let (text, _) = round_trip(&input(value));
        assert!(text.contains("items[]"), "{text}");
        assert!(
            !text.contains("fulfillment_method_for_current_order=main"),
            "{text}"
        );
        assert!(
            !text
                .split(['\n', '\t'])
                .any(|cell| cell.trim_start().starts_with("index=4")),
            "{text}"
        );
    }
}

#[test]
fn keeps_large_child_blocks_in_the_document() {
    let rows = (0..2048)
        .map(|i| {
            json!({
                "identifier": i, "display_name": format!("name{}", i * 13 % 714),
                "active": i % 4 == 1
            })
        })
        .collect::<Vec<_>>();
    let input = input(json!([
        {"order": "first", "items": rows[..1024]},
        {"order": "second", "items": rows[1024..]}
    ]));
    let (text, _) = round_trip(&input);
    assert!(text.contains("items[]"));
}

fn different_iso_shapes() -> JsonValue {
    let stamps = [
        "2026-03-05T12:34:56.123456789",
        "2026-01-15T12:34:56.987+05:30",
        "2026-06-21T12:34:56.345+05:30",
    ];
    input(Value::Array(
        (0..18)
            .map(|i| {
                json!({
                    "at": stamps[i % 3], "city": format!("c{}", i * 3 % 23)
                })
            })
            .collect(),
    ))
}

#[test]
fn keeps_a_compact_table_for_different_iso_shapes() {
    let (text, _) = round_trip(&different_iso_shapes());
    let body = if text.starts_with("@dict ") {
        text.split_once('\n').unwrap().1
    } else {
        &text
    };
    assert!(body.starts_with("[18]\n"), "{text}");
    assert!(!text.contains("at@"));
}

fn mixed_nested() -> JsonValue {
    input(json!({"rows": (0..45).map(|i| json!({
        "index": i,
        "a": [i, i * i, true],
        "b": [format!("a{i}"), format!("b{i}"), format!("c{i}"), format!("d{i}")]
    })).collect::<Vec<_>>() }))
}

#[test]
fn inline_rule_covers_tables_with_inline_and_json_cells() {
    let pure = input(Value::Array((0..45).map(|i| json!({
        "salary": 1800 + i * 73 % 109,
        "meta": if i % 2 == 1 { json!([true, format!("f{i}"), format!("b{i}"), format!("z{i}")]) } else { json!([format!("a{i}"), format!("d{i}"), format!("g{i}"), format!("h{i}")]) },
        "where": if i % 3 == 0 { "uk" } else { "us" }
    })).collect()));
    let (text, rules) = round_trip(&pure);
    assert!(
        text.contains("[a0,d0,g0,h0]") || text.starts_with("@dict "),
        "{text}"
    );
    assert!(!rules.contains("Nested cells use JSON."));
    assert!(rules.contains(INLINE_RULE));

    let (text, rules) = round_trip(&mixed_nested());
    assert!(
        text.contains("[0,0,true]") && text.contains("[a0,b0,c0,d0]"),
        "{text}"
    );
    assert!(!rules.contains("Nested cells use JSON."));
    assert!(rules.contains(INLINE_RULE));
}

fn legacy_pricing_rows() -> JsonValue {
    input(json!([{"user": {"name": "u0"}, "city": "c0"}, {"user": {"name": "u1"}, "city": "c1"}]))
}

fn unicode_template_rows(mid: &str) -> JsonValue {
    input(Value::Array(
        (0..20)
            .map(|i| {
                json!({
                    "qty": i * i % 347,
                    "word": format!(
                        "{}{i}{mid}{}{}",
                        char::from(b'A' + i as u8 % 26),
                        i + 81,
                        char::from(b'A' + (i * 13) as u8 % 26),
                    ),
                })
            })
            .collect(),
    ))
}

#[test]
fn prices_two_astral_characters_as_four_template_units() {
    let value = unicode_template_rows("🤖🙂");
    let (text, rules) = round_trip(&value);
    assert!(text.starts_with("[20]\nqty\tword~*🤖🙂*\n"), "{text}");
    assert!(rules.contains("or col~p*m*s with left|right"), "{rules}");
    let legacy = encode_with(&value, EncodeOptions::with_format(FormatVersion::V1_6)).unwrap();
    assert!(legacy.starts_with("[20]\nqty\tword\n"), "{legacy}");
    assert_eq!(
        decode(&legacy).unwrap().to_compact_json(),
        value.to_compact_json()
    );
}

fn surrogate_template_rows() -> JsonValue {
    let rows: Vec<_> = (0..30).map(|i| {
        let surrogate = if i % 2 == 0 { r"\udfff" } else { r"\ud800" };
        format!(
            r#"{{"n":{},"word":"long_shared_affix_before_{surrogate}{}_long_shared_affix_after"}}"#,
            i * i % 347,
            i * i % 113,
        )
    }).collect();
    JsonValue::parse_json(&format!("[{}]", rows.join(","))).unwrap()
}

#[test]
fn keeps_lone_surrogates_escaped_inside_template_cells() {
    let (text, rules) = round_trip(&surrogate_template_rows());
    assert!(text.starts_with("[30]\nn\tword~long_shared_affix_before_*_long_shared_affix_after\n"));
    assert!(text.contains(r#""\udfff0""#));
    assert!(rules.contains("JSON quotes distinguish"));
}

fn surrogate_sequence_rows() -> JsonValue {
    let rows: Vec<_> = (0..16)
        .map(|i| {
            format!(
                r#"{{"id":"job_\ud800_{i:03}","name":"name{}"}}"#,
                i * 13 % 17
            )
        })
        .collect();
    JsonValue::parse_json(&format!("[{}]", rows.join(","))).unwrap()
}

#[test]
fn keeps_lone_surrogates_escaped_inside_string_sequences() {
    let value = surrogate_sequence_rows();
    let (text, _) = round_trip(&value);
    assert!(
        text.starts_with("[16]\nid+=\"job_\\ud800_000\"\tname~name*\n"),
        "{text}"
    );
    let legacy = encode_with(&value, EncodeOptions::with_format(FormatVersion::V1_6)).unwrap();
    assert!(!legacy.contains("id+="), "{legacy}");
    assert_eq!(
        decode(&legacy).unwrap().to_compact_json(),
        value.to_compact_json()
    );
}

#[test]
fn prices_candidates_with_the_same_rules_as_the_public_decoder() {
    let (text, rules) = round_trip(&legacy_pricing_rows());
    assert_eq!(text, "[2]\nuser.name\tcity\nu0\tc0\nu1\tc1");
    assert_eq!(
        rules,
        "Tables use tab-separated headers and rows. Header a.b is field b in object a."
    );
}

fn unicode_dictionary_rows(term_length: usize) -> JsonValue {
    let term = "𐐀".repeat(term_length / 2) + if term_length % 2 == 1 { "a" } else { "" };
    input(Value::Array(
        (0..36)
            .map(|i| {
                let prefix = [
                    "連絡",
                    "état",
                    "界面",
                    "𝟐௧Ⅻ",
                    "a\u{0301}",
                    "τεστ",
                    "x\u{0345}",
                ][i % 7];
                let word = if i % 5 == 0 { "other" } else { &term };
                json!({
                    "tag": format!("t{}", i * 13 % 71),
                    "path": format!("{prefix}/{word}/{}", i * 19 % 89),
                    "note": format!("{}:⛰️\u{0085}🏷️\u{feff}^", i * 11 % 109)
                })
            })
            .collect(),
    ))
}

fn node_batch(payload: &str) -> JsonValue {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap();
    let mut node = Command::new("node")
        .args([
            "--input-type=module",
            "-e",
            r#"
            import { readFileSync } from "node:fs";
            import { decode, encode, rulesFor } from "./packages/terset/src/index.ts";
            const cases = JSON.parse(readFileSync(0, "utf8"));
            process.stdout.write(JSON.stringify(cases.map(value => {
                const text = encode(value, { format: "1.7" });
                if (JSON.stringify(decode(text)) !== JSON.stringify(value)) {
                    throw new Error("TypeScript round-trip mismatch");
                }
                return [text, rulesFor(text)];
            })));
        "#,
        ])
        .current_dir(root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("Node must be available for the TypeScript parity check");
    node.stdin
        .take()
        .unwrap()
        .write_all(payload.as_bytes())
        .unwrap();
    let output = node.wait_with_output().unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    JsonValue::parse_json(std::str::from_utf8(&output.stdout).unwrap()).unwrap()
}

#[test]
fn typescript_parity_for_finite_numbers_across_binary_exponents() {
    let mut state = 0x9e3779b97f4a7c15u64;
    let numbers = JsonValue::Array(
        (0..2048)
            .filter_map(|_| {
                state ^= state << 13;
                state ^= state >> 7;
                state ^= state << 17;
                let number = f64::from_bits(state);
                (number.is_finite() && number != 0.0).then(|| JsonValue::from(number))
            })
            .collect(),
    );
    let payload = JsonValue::Array(vec![numbers.clone()]).to_compact_json();
    let expected = node_batch(&payload);
    let pair = expected.as_array().unwrap()[0].as_array().unwrap();
    let (text, rules) = round_trip(&numbers);
    assert_eq!(rules, pair[1].as_str().unwrap());
    let expected_text = pair[0].as_str().unwrap();
    for (actual, expected) in text.split(',').zip(expected_text.split(',')) {
        assert_eq!(actual, expected, "number spelling");
    }
    assert_eq!(text.len(), expected_text.len());
}

#[test]
fn typescript_parity_for_all_eleven_headline_datasets_and_edge_cases() {
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest.join("../../apps/site/src/data/count-cases.json")).unwrap();
    let benchmark = JsonValue::parse_json(&raw).unwrap();
    let benchmarks = benchmark
        .as_object()
        .unwrap()
        .get("cases")
        .unwrap()
        .as_array()
        .unwrap();
    assert_eq!(benchmarks.len(), 11);
    let mut cases: Vec<_> = benchmarks
        .iter()
        .map(|case| {
            let fields = case.as_object().unwrap();
            (
                fields.get("name").unwrap().as_str().unwrap(),
                fields.get("data").unwrap().clone(),
            )
        })
        .collect();
    cases.extend([
        ("mixed root", mixed_root()),
        ("mixed nested", mixed_nested()),
        ("ISO long fraction with offset", offset_rows()),
        ("mixed ISO shapes", different_iso_shapes()),
        ("literal dictionary markers", dictionary_paths(true)),
        (
            "dictionary term of 256 UTF-16 units",
            unicode_dictionary_rows(256),
        ),
        (
            "dictionary term of 257 UTF-16 units",
            unicode_dictionary_rows(257),
        ),
        ("child-table minority defaults", input(orders())),
        (
            "named child-table minority defaults",
            input(json!({"orders": orders()})),
        ),
        ("legacy rule pricing", legacy_pricing_rows()),
        ("combined Format 1.7 rules", mixed_rules_rows()),
        (
            "astral characters in two-slot templates",
            unicode_template_rows("🤖🙂"),
        ),
        (
            "lone surrogates in template cells",
            surrogate_template_rows(),
        ),
        (
            "lone surrogates in string sequences",
            surrogate_sequence_rows(),
        ),
        (
            "lone surrogates and numeric keys",
            JsonValue::parse_json(
                r#"{"z":{"42":"\ud800","3":"𐐀","k":"x\ty"},"a":[1e-7,1e21,"\udfff","𐐀"]}"#,
            )
            .unwrap(),
        ),
        (
            "comma in sequence start",
            input(Value::Array(
                (0..30)
                    .map(|i| json!({"qty": (i * i) % 83, "name": format!("item7,{}", i + 2)}))
                    .collect(),
            )),
        ),
        (
            "asterisk in template default",
            input(Value::Array(
                (0..30)
                    .map(|i| json!({
                        "qty": (i * i) % 83,
                        "name": if i % 3 != 0 { "abc_a*b_end".to_owned() } else { format!("abc_hello{i}_end") }
                    }))
                    .collect(),
            )),
        ),
        (
            "leading equals in default",
            input(Value::Array(
                (0..30)
                    .map(|i| json!({
                        "qty": (i * i) % 83,
                        "name": if i % 3 != 0 { "=paid".to_owned() } else { format!("u{i}") }
                    }))
                    .collect(),
            )),
        ),
        (
            "name=value final column default",
            input(Value::Array(
                (0..30)
                    .map(|i| json!({
                        "qty": (i * i) % 83,
                        "name": if i % 3 != 0 { "value".to_owned() } else { format!("u{i}") }
                    }))
                    .collect(),
            )),
        ),
        (
            "quoted equals child header",
            input(Value::Array(
                (0..2)
                    .map(|i| {
                        let items: Vec<_> = (0..6)
                            .map(|j| json!({"label": "holding", "amount": (i + j * j) % 19}))
                            .collect();
                        if i == 0 {
                            json!({"a=b": i * i, "items": items})
                        } else {
                            json!({"a=b": i * i, "items": items, "type": 1})
                        }
                    })
                    .collect(),
            )),
        ),
        (
            "nullable nested with sparse break candidate",
            input(json!({
                "1": (0..6).map(|i| json!({"k~": format!("https://x.io/item/{}/view", 14 + i * 7)})).collect::<Vec<_>>(),
                "id": [
                    {"tags": {"x": 0, "y": null}},
                    {"x=y": 0, "tags": {"x": 0, "y": 0}},
                    {"x=y": 0, "tags": null},
                    {"b": []}
                ]
            })),
        ),
    ]);

    let payload = JsonValue::Array(cases.iter().map(|(_, data)| data.clone()).collect());
    let expected = node_batch(&payload.to_compact_json());
    let expected = expected.as_array().unwrap();
    assert_eq!(expected.len(), cases.len());
    for ((label, data), result) in cases.iter().zip(expected) {
        let (text, rules) = round_trip(data);
        let pair = result.as_array().unwrap();
        assert_eq!(text, pair[0].as_str().unwrap(), "{label}: encoded text");
        assert_eq!(rules, pair[1].as_str().unwrap(), "{label}: fitted rules");
        let text16 = encode_with(data, EncodeOptions::with_format(FormatVersion::V1_6)).unwrap();
        assert_eq!(decode(&text16).unwrap(), *data, "{label}: 1.6 round-trip");
        rules_for(&text16).unwrap();
    }
}

#[test]
fn encode_profile_selects_canonical_text() {
    use terset::EncodeProfile;

    let rows: Vec<_> = ["A", "B", "C", "D"]
        .iter()
        .map(|name| json!({"name": name, "city": "San Francisco"}))
        .collect();
    let data = Value::Array(rows);
    let value = input(data.clone());
    for (profile, format) in [
        (EncodeProfile::Compact, FormatVersion::V1_7),
        (EncodeProfile::Readable, FormatVersion::V1_5),
    ] {
        assert_eq!(profile.as_str().parse::<EncodeProfile>().unwrap(), profile);
        let options = EncodeOptions::with_profile(profile);
        let text = encode_with(&value, options).unwrap();
        assert_eq!(text, encode_with(&value, EncodeOptions { format }).unwrap());
        assert_eq!(decode(&text).unwrap(), value);
        assert_eq!(
            text.contains("city==San Francisco"),
            profile == EncodeProfile::Compact
        );
        #[cfg(feature = "serde")]
        {
            assert_eq!(terset::encode_serde(&data, options).unwrap(), text);
            assert_eq!(terset::to_string_with(&data, options).unwrap(), text);
        }
    }
}
