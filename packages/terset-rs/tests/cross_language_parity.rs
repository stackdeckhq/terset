use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};

use terset::{
    decode, encode_with, encode_with_rules, rules_for, write_prompt, EncodeOptions, EncodeProfile,
    FormatVersion, JsonObject, JsonString, JsonValue, WriteColumn, WriteColumnType, WriteDefault,
    WriteOptions,
};

fn repo_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

/// Deterministic XorShift64 PRNG so fuzz parity is 100% reproducible.
struct Rng(u64);

impl Rng {
    fn new(seed: u64) -> Self {
        Self(seed)
    }
    fn next_u64(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    fn gen_range(&mut self, upper: usize) -> usize {
        (self.next_u64() as usize) % upper
    }
    fn gen_bool(&mut self, num: usize, den: usize) -> bool {
        self.gen_range(den) < num
    }
}

fn generate_fuzz_cases(count: usize) -> Vec<JsonValue> {
    let mut rng = Rng::new(0xDEAD_BEEF_CAFE_BABE);
    let mut cases = Vec::with_capacity(count);

    let words = [
        "alpha",
        "beta",
        "gamma",
        "true",
        "false",
        "null",
        "007",
        "42",
        "-0",
        "1e3",
        ".5",
        " lead",
        "trail ",
        "a\tb",
        "a\nb",
        "a\"b",
        "x=1",
        "a: b",
        "k[2]:",
        "k{2}:",
        "",
        "user@example.com",
        "https://cdn.example.com/img/001.png",
        "ORD-0001",
        "😀",
        "café",
    ];
    let nums: [f64; 14] = [
        0.0,
        1.0,
        -1.0,
        42.0,
        1e-6,
        1e-7,
        1e20,
        1e21,
        0.1 + 0.2,
        5e-324,
        1.7976931348623157e308,
        -9007199254740991.0,
        9007199254740991.0,
        std::f64::consts::PI,
    ];

    for i in 0..count {
        let kind = i % 8;
        let val = match kind {
            // 0: Sequence + constant + template + default table
            0 => {
                let n = 3 + rng.gen_range(12);
                let base_seq = (rng.gen_range(500) as i64) - 100;
                let step = [1, 2, 5, -1, 10][rng.gen_range(5)];
                let base_ts_min = rng.gen_range(60) as i64;
                let mut rows = Vec::with_capacity(n);
                for r in 0..n {
                    let mut row = JsonObject::new();
                    row.insert("id", format!("ID-{:04}", 100 + r));
                    row.insert("seq", (base_seq + (r as i64) * step) as f64);
                    row.insert("kind", "event");
                    row.insert(
                        "ts",
                        format!("2026-05-01T00:{:02}:00.000Z", (base_ts_min + r as i64) % 60),
                    );
                    row.insert(
                        "url",
                        format!("https://api.example.com/v1/items/item_{}/detail", r),
                    );
                    row.insert("status", if rng.gen_bool(3, 4) { "ok" } else { "err" });
                    rows.push(JsonValue::Object(row));
                }
                let mut root = JsonObject::new();
                root.insert("events", JsonValue::Array(rows));
                JsonValue::Object(root)
            }
            // 1: Nullable & sparse nested objects
            1 => {
                let n = 4 + rng.gen_range(10);
                let mut rows = Vec::with_capacity(n);
                for r in 0..n {
                    let mut row = JsonObject::new();
                    row.insert("id", format!("u{}", r));
                    let mode = rng.gen_range(4);
                    if mode == 0 {
                        row.insert("meta", JsonValue::Null);
                    } else if mode == 1 || mode == 2 {
                        let mut meta = JsonObject::new();
                        meta.insert(
                            "city",
                            ["Porto", "Lagos", "Osaka", "Lima"][rng.gen_range(4)],
                        );
                        if mode == 1 || rng.gen_bool(1, 2) {
                            meta.insert("zip", format!("{:04}", 1000 + r * 7));
                        }
                        row.insert("meta", JsonValue::Object(meta));
                    }
                    if rng.gen_bool(1, 2) {
                        row.insert("note", words[rng.gen_range(words.len())]);
                    }
                    rows.push(JsonValue::Object(row));
                }
                JsonValue::Array(rows)
            }
            // 2: Sparse / break rows table
            2 => {
                let n = 4 + rng.gen_range(12);
                let mut rows = Vec::with_capacity(n);
                for r in 0..n {
                    let mut row = JsonObject::new();
                    if rng.gen_bool(1, 4) {
                        // Sparse break row lacking first col
                        row.insert("c", (r * 3) as f64);
                        if rng.gen_bool(1, 2) {
                            row.insert("extra", words[rng.gen_range(words.len())]);
                        }
                    } else {
                        row.insert("a", format!("row{}", r));
                        row.insert("b", words[rng.gen_range(words.len())]);
                        row.insert("c", (r * 10) as f64);
                        row.insert("d", rng.gen_bool(1, 2));
                        if rng.gen_bool(1, 3) {
                            row.insert("e", nums[rng.gen_range(nums.len())]);
                        }
                    }
                    rows.push(JsonValue::Object(row));
                }
                JsonValue::Array(rows)
            }
            // 3: Child tables (1 or 2 child columns, depth 1-2)
            3 => {
                let n = 3 + rng.gen_range(6);
                let mut rows = Vec::with_capacity(n);
                for r in 0..n {
                    let mut row = JsonObject::new();
                    row.insert("batch", format!("B{}", r));
                    let c_len = rng.gen_range(4);
                    if c_len == 0 && rng.gen_bool(1, 2) {
                        row.insert("lines", JsonValue::Null);
                    } else {
                        let mut lines = Vec::with_capacity(c_len);
                        for k in 0..c_len {
                            let mut line = JsonObject::new();
                            line.insert("sku", format!("SKU-{}", k + 1));
                            line.insert("qty", (k + 1) as f64);
                            line.insert(
                                "long_description_field_for_savings",
                                "standard_warehouse_item_record",
                            );
                            lines.push(JsonValue::Object(line));
                        }
                        row.insert("lines", JsonValue::Array(lines));
                    }
                    rows.push(JsonValue::Object(row));
                }
                let mut root = JsonObject::new();
                root.insert("orders", JsonValue::Array(rows));
                JsonValue::Object(root)
            }
            // 4: Keyed tables + array-index keys
            4 => {
                let n = 2 + rng.gen_range(6);
                let mut map = JsonObject::new();
                let key_pool = ["k0", "k1", "k2", "k3", "k4", "k5", "k6", "k7"];
                for k in &key_pool[..n] {
                    let mut entry = JsonObject::new();
                    entry.insert("10", nums[rng.gen_range(nums.len())]);
                    entry.insert("2", words[rng.gen_range(words.len())]);
                    entry.insert("01", rng.gen_bool(1, 2));
                    entry.insert("4294967294", "max_idx");
                    entry.insert("4294967295", "not_idx");
                    map.insert(*k, JsonValue::Object(entry));
                }
                let mut root = JsonObject::new();
                root.insert("lookup", JsonValue::Object(map));
                JsonValue::Object(root)
            }
            // 5: Path entries (nested objects with tables to cross 256-byte margin)
            5 => {
                let mut inner = JsonObject::new();
                let mut rows = Vec::new();
                for r in 0..8 {
                    let mut row = JsonObject::new();
                    row.insert("id", format!("p{}", r));
                    row.insert("long_column_name_one", format!("value_{}", r));
                    row.insert("long_column_name_two", (r * 100) as f64);
                    rows.push(JsonValue::Object(row));
                }
                inner.insert("records", JsonValue::Array(rows));
                inner.insert("version", 2.0);
                let mut mid = JsonObject::new();
                mid.insert("section", JsonValue::Object(inner));
                let mut root = JsonObject::new();
                root.insert("service", JsonValue::Object(mid));
                JsonValue::Object(root)
            }
            // 6: Two-slot interior constant templates
            6 => {
                let n = 4 + rng.gen_range(8);
                let mut rows = Vec::with_capacity(n);
                for r in 0..n {
                    let mut row = JsonObject::new();
                    row.insert(
                        "path",
                        format!(
                            "s3://bucket-prod/region-{}/archives/2026/part-{:03}.parquet",
                            ["us", "eu", "ap"][r % 3],
                            r
                        ),
                    );
                    row.insert("bytes", (1024 * (r + 1)) as f64);
                    rows.push(JsonValue::Object(row));
                }
                JsonValue::Array(rows)
            }
            // 7: Tricky scalars, edge numbers, quoted keys, lone-column lookalikes
            _ => {
                let n = 2 + rng.gen_range(6);
                let mut rows = Vec::with_capacity(n);
                for _ in 0..n {
                    let mut row = JsonObject::new();
                    row.insert("a.b", words[rng.gen_range(words.len())]);
                    row.insert("@key", nums[rng.gen_range(nums.len())]);
                    if rng.gen_bool(1, 2) {
                        row.insert("id", words[rng.gen_range(words.len())]);
                    }
                    rows.push(JsonValue::Object(row));
                }
                JsonValue::Array(rows)
            }
        };
        cases.push(val);
    }
    cases
}

fn run_node_batch(payload: &str) -> String {
    let root = repo_root();
    let script = r#"
import { encode, encodeWithRules, rulesFor } from "./packages/terset/src/index.ts";
let data = "";
for await (const chunk of process.stdin) data += chunk;
const req = JSON.parse(data);
const formats = ["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"];
const out = req.map((val) => {
  const perFmt = {};
  for (const fmt of formats) {
    const enc = encode(val, { format: fmt });
    const single = encodeWithRules(val, { format: fmt });
    perFmt[fmt] = [enc, rulesFor(enc), single.text, single.rules];
  }
  for (const profile of ["compact", "readable"]) {
    perFmt[profile] = encode(val, { profile });
    const single = encodeWithRules(val, { profile });
    perFmt[`${profile}:single`] = [single.text, single.rules];
  }
  return perFmt;
});
process.stdout.write(JSON.stringify(out));
"#;
    let mut child = Command::new("node")
        .arg("--input-type=module")
        .arg("-e")
        .arg(script)
        .current_dir(&root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("node must be available for cross-language parity test");

    child
        .stdin
        .take()
        .unwrap()
        .write_all(payload.as_bytes())
        .unwrap();
    let output = child.wait_with_output().unwrap();
    assert!(
        output.status.success(),
        "node failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    String::from_utf8(output.stdout).unwrap()
}

fn run_python_batch(payload: &str) -> String {
    let root = repo_root();
    let script = r#"
import json, sys
sys.path.insert(0, "packages/terset-py/src")
import terset
req = json.loads(sys.stdin.read())
formats = ["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"]
out = []
for val in req:
    per_fmt = {}
    for fmt in formats:
        enc = terset.encode(val, format=fmt)
        per_fmt[fmt] = [enc, terset.rules_for(enc), *terset.encode_with_rules(val, format=fmt)]
    for profile in ("compact", "readable"):
        per_fmt[profile] = terset.encode(val, profile=profile)
        per_fmt[profile + ":single"] = list(terset.encode_with_rules(val, profile=profile))
    out.append(per_fmt)
sys.stdout.write(json.dumps(out))
"#;
    let mut child = Command::new("python3")
        .arg("-c")
        .arg(script)
        .current_dir(&root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("python3 must be available for cross-language parity test");

    child
        .stdin
        .take()
        .unwrap()
        .write_all(payload.as_bytes())
        .unwrap();
    let output = child.wait_with_output().unwrap();
    assert!(
        output.status.success(),
        "python3 failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    String::from_utf8(output.stdout).unwrap()
}

fn assert_parity_batch(label: &str, cases: &[JsonValue]) {
    let payload = JsonValue::Array(cases.to_vec()).to_compact_json();
    let node_out = JsonValue::parse_json(&run_node_batch(&payload)).unwrap();
    let py_out = JsonValue::parse_json(&run_python_batch(&payload)).unwrap();
    let node_arr = node_out.as_array().unwrap();
    let py_arr = py_out.as_array().unwrap();

    let formats = [
        FormatVersion::V1_0,
        FormatVersion::V1_1,
        FormatVersion::V1_2,
        FormatVersion::V1_3,
        FormatVersion::V1_4,
        FormatVersion::V1_5,
        FormatVersion::V1_6,
        FormatVersion::V1_7,
    ];

    for (idx, val) in cases.iter().enumerate() {
        let node_obj = node_arr[idx].as_object().unwrap();
        let py_obj = py_arr[idx].as_object().unwrap();
        for profile in [EncodeProfile::Compact, EncodeProfile::Readable] {
            let options = EncodeOptions::with_profile(profile);
            let text = encode_with(val, options).unwrap();
            let single = encode_with_rules(val, options).unwrap();
            assert_eq!(single.text, text, "{label} #{idx} {profile:?} single text");
            assert_eq!(
                single.rules,
                rules_for(&text).unwrap(),
                "{label} #{idx} {profile:?} single rules"
            );
            for result in [node_obj, py_obj] {
                let other = result.get(profile.as_str()).unwrap().as_str().unwrap();
                assert_eq!(text, other, "{label} #{idx} {profile:?}");
                let pair = result
                    .get(&format!("{}:single", profile.as_str()))
                    .unwrap()
                    .as_array()
                    .unwrap();
                assert_eq!(pair[0].as_str().unwrap(), single.text, "{label} #{idx}");
                assert_eq!(pair[1].as_str().unwrap(), single.rules, "{label} #{idx}");
            }
        }
        for &fmt in &formats {
            let rust_enc = encode_with(val, EncodeOptions::with_format(fmt)).unwrap_or_else(|e| {
                panic!(
                    "[{} #{} fmt={}] rust encode failed: {}",
                    label,
                    idx,
                    fmt.as_str(),
                    e
                )
            });
            let rust_rules = rules_for(&rust_enc).unwrap_or_else(|e| {
                panic!(
                    "[{} #{} fmt={}] rust rules_for failed: {}",
                    label,
                    idx,
                    fmt.as_str(),
                    e
                )
            });
            let rust_dec = decode(&rust_enc).unwrap_or_else(|e| {
                panic!(
                    "[{} #{} fmt={}] rust decode failed: {}",
                    label,
                    idx,
                    fmt.as_str(),
                    e
                )
            });
            assert_eq!(
                &rust_dec,
                val,
                "[{} #{} fmt={}] rust roundtrip mismatch",
                label,
                idx,
                fmt.as_str()
            );

            let single = encode_with_rules(val, EncodeOptions::with_format(fmt)).unwrap();
            assert_eq!(
                (single.text.as_str(), single.rules.as_str()),
                (rust_enc.as_str(), rust_rules.as_str()),
                "[{} #{} fmt={}] Rust encode_with_rules mismatch",
                label,
                idx,
                fmt.as_str()
            );
            for (language, result) in [("JS", node_obj), ("Python", py_obj)] {
                let pair = result.get(fmt.as_str()).unwrap().as_array().unwrap();
                assert_eq!(
                    (pair[2].as_str().unwrap(), pair[3].as_str().unwrap()),
                    (pair[0].as_str().unwrap(), pair[1].as_str().unwrap()),
                    "[{} #{} fmt={}] {} single pass mismatch",
                    label,
                    idx,
                    fmt.as_str(),
                    language
                );
            }

            let node_pair = node_obj.get(fmt.as_str()).unwrap().as_array().unwrap();
            let node_enc = node_pair[0].as_str().unwrap();
            let node_rules = node_pair[1].as_str().unwrap();
            assert_eq!(
                rust_enc,
                node_enc,
                "[{} #{} fmt={}] Rust vs JS encode mismatch",
                label,
                idx,
                fmt.as_str()
            );
            assert_eq!(
                rust_rules,
                node_rules,
                "[{} #{} fmt={}] Rust vs JS rules_for mismatch",
                label,
                idx,
                fmt.as_str()
            );

            let py_pair = py_obj.get(fmt.as_str()).unwrap().as_array().unwrap();
            let py_enc = py_pair[0].as_str().unwrap();
            let py_rules = py_pair[1].as_str().unwrap();
            assert_eq!(
                rust_enc,
                py_enc,
                "[{} #{} fmt={}] Rust vs Python encode mismatch",
                label,
                idx,
                fmt.as_str()
            );
            assert_eq!(
                rust_rules,
                py_rules,
                "[{} #{} fmt={}] Rust vs Python rules_for mismatch",
                label,
                idx,
                fmt.as_str()
            );
        }
    }
}

#[test]
fn fuzz_parity_with_js_and_python() {
    let cases = generate_fuzz_cases(240);
    assert_parity_batch("fuzz", &cases);
}

#[test]
fn real_benchmark_datasets_parity_with_js_and_python() {
    let root = repo_root();
    let mut datasets: Vec<JsonValue> = Vec::new();

    // Load all 11 core benchmark datasets
    let bench_raw = fs::read_to_string(root.join("bench/data/datasets.json")).unwrap();
    let bench_val = JsonValue::parse_json(&bench_raw).unwrap();
    for item in bench_val.as_array().unwrap() {
        datasets.push(item.as_object().unwrap().get("data").unwrap().clone());
    }

    // Load NWS weather gridpoint & USGS earthquakes real-world files
    for rel in [
        "bench/data/real/nws-gridpoint-lwx-97-71.json",
        "bench/data/real/usgs-earthquakes-all-day.geojson",
    ] {
        let raw = fs::read_to_string(root.join(rel)).unwrap();
        datasets.push(JsonValue::parse_json(&raw).unwrap());
    }

    assert_parity_batch("real_datasets", &datasets);
}

#[test]
fn write_prompt_parity_with_js_and_python() {
    let cols = vec![
        WriteColumn::new("id", WriteColumnType::String).with_prefix("ORD-"),
        WriteColumn::new("qty", WriteColumnType::Number).with_default(WriteDefault::Number(1.0)),
        WriteColumn::new("active", WriteColumnType::Boolean),
        WriteColumn::new("note", WriteColumnType::String).with_nullable(true),
    ];
    let v1 = write_prompt(&cols, None).unwrap();
    let v2 = write_prompt(&cols, Some(&WriteOptions::compact())).unwrap();

    let root = repo_root();
    let js_out = Command::new("node")
        .arg("--input-type=module")
        .arg("-e")
        .arg(
            r#"
import { writePrompt } from "./packages/terset/src/index.ts";
const cols = [
  { path: "id", type: "string", prefix: "ORD-" },
  { path: "qty", type: "number", default: 1 },
  { path: "active", type: "boolean" },
  { path: "note", type: "string", nullable: true },
];
process.stdout.write(JSON.stringify([writePrompt(cols), writePrompt(cols, { compact: true })]));
"#,
        )
        .current_dir(&root)
        .output()
        .unwrap();
    assert!(js_out.status.success());
    let js_arr = JsonValue::parse_json(&String::from_utf8(js_out.stdout).unwrap()).unwrap();
    let js_v1 = js_arr.as_array().unwrap()[0].as_str().unwrap();
    let js_v2 = js_arr.as_array().unwrap()[1].as_str().unwrap();
    assert_eq!(v1, js_v1, "write_prompt v1 mismatch with JS");
    assert_eq!(v2, js_v2, "write_prompt v2 compact mismatch with JS");

    let py_out = Command::new("python3")
        .arg("-c")
        .arg(
            r#"
import json, sys
sys.path.insert(0, "packages/terset-py/src")
from terset import write_prompt
cols = [
  {"path": "id", "type": "string", "prefix": "ORD-"},
  {"path": "qty", "type": "number", "default": 1},
  {"path": "active", "type": "boolean"},
  {"path": "note", "type": "string", "nullable": True},
]
sys.stdout.write(json.dumps([write_prompt(cols), write_prompt(cols, compact=True)]))
"#,
        )
        .current_dir(&root)
        .output()
        .unwrap();
    assert!(py_out.status.success());
    let py_arr = JsonValue::parse_json(&String::from_utf8(py_out.stdout).unwrap()).unwrap();
    let py_v1 = py_arr.as_array().unwrap()[0].as_str().unwrap();
    let py_v2 = py_arr.as_array().unwrap()[1].as_str().unwrap();
    assert_eq!(v1, py_v1, "write_prompt v1 mismatch with Python");
    assert_eq!(v2, py_v2, "write_prompt v2 compact mismatch with Python");

    // Ensure JsonString import is exercised
    let _ = JsonString::from("ok");
}
