use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::time::Instant;

use terset::{decode, encode, JsonValue};

fn repo_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

struct BenchResult {
    name: String,
    json_bytes: usize,
    terset_bytes: usize,
    rust_enc_ms: f64,
    rust_dec_ms: f64,
    serde_ser_ms: f64,
    serde_de_ms: f64,
    js_enc_ms: f64,
    js_dec_ms: f64,
    py_enc_ms: f64,
    py_dec_ms: f64,
}

fn measure_rust(raw: &str, iters: usize) -> (usize, usize, f64, f64, f64, f64) {
    let val = JsonValue::parse_json(raw).unwrap();
    let compact = val.to_compact_json();
    let encoded = encode(&val).unwrap();
    assert_eq!(decode(&encoded).unwrap(), val);

    // Warmup
    for _ in 0..3 {
        let _ = encode(&val).unwrap();
        let _ = decode(&encoded).unwrap();
    }

    let t0 = Instant::now();
    for _ in 0..iters {
        std::hint::black_box(encode(std::hint::black_box(&val)).unwrap());
    }
    let enc_ms = t0.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

    let t1 = Instant::now();
    for _ in 0..iters {
        std::hint::black_box(decode(std::hint::black_box(&encoded)).unwrap());
    }
    let dec_ms = t1.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

    let sv: serde_json::Value = serde_json::from_str(&compact).unwrap();
    for _ in 0..3 {
        let _ = serde_json::to_string(&sv).unwrap();
        let _: serde_json::Value = serde_json::from_str(&compact).unwrap();
    }

    let t2 = Instant::now();
    for _ in 0..iters {
        std::hint::black_box(serde_json::to_string(std::hint::black_box(&sv)).unwrap());
    }
    let serde_ser_ms = t2.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

    let t3 = Instant::now();
    for _ in 0..iters {
        let v: serde_json::Value = serde_json::from_str(std::hint::black_box(&compact)).unwrap();
        std::hint::black_box(v);
    }
    let serde_de_ms = t3.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

    (
        compact.len(),
        encoded.len(),
        enc_ms,
        dec_ms,
        serde_ser_ms,
        serde_de_ms,
    )
}

fn measure_js(root: &PathBuf, rel_path: &str, is_suite: bool, iters: usize) -> (f64, f64) {
    let script = format!(
        r#"
import fs from "node:fs";
import {{ performance }} from "node:perf_hooks";
import {{ encode, decode }} from "./packages/terset/src/index.ts";
const raw = JSON.parse(fs.readFileSync({:?}, "utf8"));
const data = {} ? raw.map(x => x.data) : [raw];
const encs = data.map(d => encode(d));
for (let w = 0; w < 3; w++) {{ for (const d of data) encode(d); for (const e of encs) decode(e); }}
const iters = {};
const t0 = performance.now();
for (let i = 0; i < iters; i++) for (const d of data) encode(d);
const encMs = (performance.now() - t0) / iters;
const t1 = performance.now();
for (let i = 0; i < iters; i++) for (const e of encs) decode(e);
const decMs = (performance.now() - t1) / iters;
console.log(encMs.toFixed(6) + " " + decMs.toFixed(6));
"#,
        rel_path,
        if is_suite { "true" } else { "false" },
        iters
    );
    let out = Command::new("node")
        .arg("--input-type=module")
        .arg("-e")
        .arg(script)
        .current_dir(root)
        .output()
        .unwrap();
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    let s = String::from_utf8(out.stdout).unwrap();
    let mut parts = s.split_whitespace();
    (
        parts.next().unwrap().parse().unwrap(),
        parts.next().unwrap().parse().unwrap(),
    )
}

fn measure_py(root: &PathBuf, rel_path: &str, is_suite: bool, iters: usize) -> (f64, f64) {
    let script = format!(
        r#"
import json, sys, time
sys.path.insert(0, "packages/terset-py/src")
import terset
with open({:?}, "r", encoding="utf-8") as f:
    raw = json.load(f)
data = [x["data"] for x in raw] if {} else [raw]
encs = [terset.encode(d) for d in data]
for _ in range(2):
    for d in data: terset.encode(d)
    for e in encs: terset.decode(e)
iters = {}
t0 = time.perf_counter()
for _ in range(iters):
    for d in data: terset.encode(d)
enc_ms = (time.perf_counter() - t0) * 1000.0 / iters
t1 = time.perf_counter()
for _ in range(iters):
    for e in encs: terset.decode(e)
dec_ms = (time.perf_counter() - t1) * 1000.0 / iters
print(f"{{enc_ms:.6f}} {{dec_ms:.6f}}")
"#,
        rel_path,
        if is_suite { "True" } else { "False" },
        iters
    );
    let out = Command::new("python3")
        .arg("-c")
        .arg(script)
        .current_dir(root)
        .output()
        .unwrap();
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    let s = String::from_utf8(out.stdout).unwrap();
    let mut parts = s.split_whitespace();
    (
        parts.next().unwrap().parse().unwrap(),
        parts.next().unwrap().parse().unwrap(),
    )
}

fn main() {
    let root = repo_root();
    let mut results = Vec::new();

    // 1. 11 benchmark datasets combined
    {
        let rel = "bench/data/datasets.json";
        let raw = fs::read_to_string(root.join(rel)).unwrap();
        let arr = JsonValue::parse_json(&raw).unwrap();
        let items: Vec<JsonValue> = arr
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x.as_object().unwrap().get("data").unwrap().clone())
            .collect();
        let iters = 200;
        let json_bytes: usize = items.iter().map(|v| v.to_compact_json().len()).sum();
        let encs: Vec<String> = items.iter().map(|v| encode(v).unwrap()).collect();
        let terset_bytes: usize = encs.iter().map(String::len).sum();
        let t0 = Instant::now();
        for _ in 0..iters {
            for v in &items {
                std::hint::black_box(encode(v).unwrap());
            }
        }
        let rust_enc_ms = t0.elapsed().as_secs_f64() * 1000.0 / (iters as f64);
        let t1 = Instant::now();
        for _ in 0..iters {
            for e in &encs {
                std::hint::black_box(decode(e).unwrap());
            }
        }
        let rust_dec_ms = t1.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

        let compacts: Vec<String> = items.iter().map(JsonValue::to_compact_json).collect();
        let svs: Vec<serde_json::Value> = compacts
            .iter()
            .map(|c| serde_json::from_str(c).unwrap())
            .collect();
        let t2 = Instant::now();
        for _ in 0..iters {
            for sv in &svs {
                std::hint::black_box(serde_json::to_string(sv).unwrap());
            }
        }
        let serde_ser_ms = t2.elapsed().as_secs_f64() * 1000.0 / (iters as f64);
        let t3 = Instant::now();
        for _ in 0..iters {
            for c in &compacts {
                let v: serde_json::Value = serde_json::from_str(c).unwrap();
                std::hint::black_box(v);
            }
        }
        let serde_de_ms = t3.elapsed().as_secs_f64() * 1000.0 / (iters as f64);

        let (js_enc_ms, js_dec_ms) = measure_js(&root, rel, true, 100);
        let (py_enc_ms, py_dec_ms) = measure_py(&root, rel, true, 20);
        results.push(BenchResult {
            name: "11-case suite".to_owned(),
            json_bytes,
            terset_bytes,
            rust_enc_ms,
            rust_dec_ms,
            serde_ser_ms,
            serde_de_ms,
            js_enc_ms,
            js_dec_ms,
            py_enc_ms,
            py_dec_ms,
        });
    }

    // 2. Real datasets: NWS Weather Gridpoint & USGS Earthquakes GeoJSON
    for (name, rel, rust_iters, js_iters, py_iters) in [
        (
            "NWS Weather (LWX)",
            "bench/data/real/nws-gridpoint-lwx-97-71.json",
            50,
            20,
            5,
        ),
        (
            "USGS Earthquakes",
            "bench/data/real/usgs-earthquakes-all-day.geojson",
            50,
            20,
            5,
        ),
    ] {
        let raw = fs::read_to_string(root.join(rel)).unwrap();
        let (json_bytes, terset_bytes, rust_enc_ms, rust_dec_ms, serde_ser_ms, serde_de_ms) =
            measure_rust(&raw, rust_iters);
        let (js_enc_ms, js_dec_ms) = measure_js(&root, rel, false, js_iters);
        let (py_enc_ms, py_dec_ms) = measure_py(&root, rel, false, py_iters);
        results.push(BenchResult {
            name: name.to_owned(),
            json_bytes,
            terset_bytes,
            rust_enc_ms,
            rust_dec_ms,
            serde_ser_ms,
            serde_de_ms,
            js_enc_ms,
            js_dec_ms,
            py_enc_ms,
            py_dec_ms,
        });
    }

    println!("| Dataset | JSON bytes | Terset 1.6 bytes | Rust enc (ms) | JS enc (ms) | Py enc (ms) | Rust dec (ms) | JS dec (ms) | Py dec (ms) | serde_json ser/de (ms) | Rust vs JS enc | Rust vs Py enc |");
    println!(
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"
    );
    for r in &results {
        println!(
            "| {} | {} | {} | {:.3} | {:.3} | {:.3} | {:.3} | {:.3} | {:.3} | {:.3} / {:.3} | {:.1}x | {:.1}x |",
            r.name,
            r.json_bytes,
            r.terset_bytes,
            r.rust_enc_ms,
            r.js_enc_ms,
            r.py_enc_ms,
            r.rust_dec_ms,
            r.js_dec_ms,
            r.py_dec_ms,
            r.serde_ser_ms,
            r.serde_de_ms,
            r.js_enc_ms / r.rust_enc_ms,
            r.py_enc_ms / r.rust_enc_ms,
        );
    }
}
