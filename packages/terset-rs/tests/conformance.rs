use std::fs;
use std::path::PathBuf;

use terset::{
    decode, encode, encode_with, encode_with_rules, rules_for, EncodeOptions, EncodeProfile,
    EncodedWithRules, FormatVersion, JsonObject, JsonString, JsonValue, RULES,
};

fn repo_root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

fn expand_recipe(recipe: &JsonObject) -> (JsonValue, String) {
    let kind = recipe.get("kind").unwrap().as_str().unwrap();
    match kind {
        "repeat-text" => {
            let text = recipe.get("text").unwrap().as_str().unwrap();
            let count = recipe.get("count").unwrap().as_f64().unwrap() as usize;
            let s = text.repeat(count);
            let mut item = JsonObject::new();
            item.insert("id", "1");
            item.insert("name", s.as_str());
            item.insert("summary", s.as_str());
            let items = JsonValue::Array(vec![JsonValue::Object(item)]);
            let items_json = items.to_compact_json();
            let mut root = JsonObject::new();
            root.insert("items", items);
            root.insert("text", s.as_str());
            let encoded = format!("items: {}\ntext: {}", items_json, s);
            (JsonValue::Object(root), encoded)
        }
        "rows" => {
            let count = recipe.get("count").unwrap().as_f64().unwrap() as usize;
            let prefix = recipe.get("prefix").unwrap().as_str().unwrap();
            let suffix = recipe.get("suffix").unwrap().as_str().unwrap();
            let mut rows = Vec::with_capacity(count);
            let mut lines = Vec::with_capacity(count + 2);
            lines.push(format!("items[{}]:", count));
            lines.push("id\tname".to_owned());
            for i in 0..count {
                let id = (i + 1).to_string();
                let name = format!("{}{}{}", prefix, i, suffix);
                let mut row = JsonObject::new();
                row.insert("id", id.as_str());
                row.insert("name", name.as_str());
                rows.push(JsonValue::Object(row));
                lines.push(format!("{}\t{}", id, name));
            }
            let mut root = JsonObject::new();
            root.insert("items", JsonValue::Array(rows));
            (JsonValue::Object(root), lines.join("\n"))
        }
        "depth" => {
            let depth = recipe.get("depth").unwrap().as_f64().unwrap() as usize;
            let leaf = recipe.get("leaf").unwrap().as_str().unwrap();
            let mut v = JsonValue::String(JsonString::from(leaf));
            for _ in 0..depth {
                let mut obj = JsonObject::new();
                obj.insert("next", v);
                v = JsonValue::Object(obj);
            }
            let mut root = JsonObject::new();
            root.insert("nested", v);
            let leaf_json = JsonValue::String(JsonString::from(leaf)).to_compact_json();
            let encoded = format!(
                "nested: {}{}{}",
                "{\"next\":".repeat(depth),
                leaf_json,
                "}".repeat(depth)
            );
            (JsonValue::Object(root), encoded)
        }
        other => panic!("Unknown recipe kind: {}", other),
    }
}

const ALL_FORMATS: [FormatVersion; 8] = [
    FormatVersion::V1_0,
    FormatVersion::V1_1,
    FormatVersion::V1_2,
    FormatVersion::V1_3,
    FormatVersion::V1_4,
    FormatVersion::V1_5,
    FormatVersion::V1_6,
    FormatVersion::V1_7,
];

/// encode_with_rules must equal encode_with plus rules_for for every option.
fn assert_single_pass_matches(input: &JsonValue, label: &str) {
    let options = [
        EncodeOptions::default(),
        EncodeOptions::with_profile(EncodeProfile::Compact),
        EncodeOptions::with_profile(EncodeProfile::Readable),
    ]
    .into_iter()
    .chain(ALL_FORMATS.map(EncodeOptions::with_format));
    for options in options {
        let text = encode_with(input, options).unwrap();
        let rules = rules_for(&text).unwrap();
        assert_eq!(
            encode_with_rules(input, options).unwrap(),
            EncodedWithRules { text, rules },
            "[{label}] {options:?}"
        );
    }
}

fn run_suite(rel_dir: &str, version: FormatVersion) {
    let dir = repo_root().join(rel_dir);

    let manifest_raw = fs::read_to_string(dir.join("manifest.json")).unwrap();
    let manifest = JsonValue::parse_json(&manifest_raw).unwrap();
    let manifest_ver = manifest
        .as_object()
        .unwrap()
        .get("formatVersion")
        .unwrap()
        .as_str()
        .unwrap();
    assert_eq!(manifest_ver, version.as_str());

    let cases_raw = fs::read_to_string(dir.join("cases.json")).unwrap();
    let cases = JsonValue::parse_json(&cases_raw).unwrap();
    let cases_arr = cases.as_array().unwrap();
    assert!(!cases_arr.is_empty());

    let mut count = 0;
    for case in cases_arr {
        let obj = case.as_object().unwrap();
        let name = obj.get("name").unwrap().as_str().unwrap();
        let (input, expected) = if let Some(recipe) = obj.get("recipe") {
            expand_recipe(recipe.as_object().unwrap())
        } else {
            let input = obj.get("input").unwrap().clone();
            let encoded = obj.get("encoded").unwrap().as_str().unwrap().to_owned();
            (input, encoded)
        };

        let actual = encode_with(&input, EncodeOptions::with_format(version))
            .unwrap_or_else(|e| panic!("[{} / {}] encode failed: {}", rel_dir, name, e));
        assert_eq!(
            actual, expected,
            "[{} / {}] encoded mismatch",
            rel_dir, name
        );

        for profile in [EncodeProfile::Compact, EncodeProfile::Readable] {
            if profile.format() == version {
                let options = EncodeOptions::with_profile(profile);
                assert_eq!(encode_with(&input, options).unwrap(), expected, "{name}");
            }
        }

        let decoded = decode(&expected)
            .unwrap_or_else(|e| panic!("[{} / {}] decode failed: {}", rel_dir, name, e));
        assert_eq!(
            decoded, input,
            "[{} / {}] decoded value/order mismatch",
            rel_dir, name
        );

        let reencoded = encode_with(&decoded, EncodeOptions::with_format(version))
            .unwrap_or_else(|e| panic!("[{} / {}] re-encode failed: {}", rel_dir, name, e));
        assert_eq!(
            reencoded, expected,
            "[{} / {}] re-encode mismatch",
            rel_dir, name
        );

        rules_for(&expected)
            .unwrap_or_else(|e| panic!("[{} / {}] rules_for failed: {}", rel_dir, name, e));
        assert_single_pass_matches(&input, &format!("{rel_dir} / {name}"));

        count += 1;
    }
    assert!(count > 0);

    // Rejections
    let rej_raw = fs::read_to_string(dir.join("rejections.json")).unwrap();
    let rej = JsonValue::parse_json(&rej_raw).unwrap();
    for (i, item) in rej.as_array().unwrap().iter().enumerate() {
        let text = match item {
            JsonValue::String(s) => s.as_str().unwrap(),
            JsonValue::Object(o) => o.get("text").unwrap().as_str().unwrap(),
            _ => panic!("[{}] unexpected rejection entry #{}", rel_dir, i),
        };
        assert!(
            decode(text).is_err(),
            "[{}] rejection #{} was unexpectedly accepted: {:?}",
            rel_dir,
            i,
            text
        );
        assert!(
            rules_for(text).is_err(),
            "[{}] rules_for unexpectedly accepted rejection #{}: {:?}",
            rel_dir,
            i,
            text
        );
    }

    // Optional rejection-errors.json (present in root conformance/)
    let rej_err_path = dir.join("rejection-errors.json");
    if rej_err_path.exists() {
        let raw = fs::read_to_string(&rej_err_path).unwrap();
        let arr = JsonValue::parse_json(&raw).unwrap();
        for item in arr.as_array().unwrap() {
            let obj = item.as_object().unwrap();
            let name = obj.get("name").unwrap().as_str().unwrap();
            let text = obj.get("text").unwrap().as_str().unwrap();
            assert!(
                decode(text).is_err(),
                "[{}] rejection-error '{}' was unexpectedly accepted: {:?}",
                rel_dir,
                name,
                text
            );
        }
    }
}

#[test]
fn conformance_1_0() {
    run_suite("conformance", FormatVersion::V1_0);
}

#[test]
fn conformance_1_1() {
    run_suite("conformance/1.1", FormatVersion::V1_1);
}

#[test]
fn conformance_1_2() {
    run_suite("conformance/1.2", FormatVersion::V1_2);
}

#[test]
fn conformance_1_3() {
    run_suite("conformance/1.3", FormatVersion::V1_3);
}

#[test]
fn conformance_1_4() {
    run_suite("conformance/1.4", FormatVersion::V1_4);
}

#[test]
fn conformance_1_5() {
    run_suite("conformance/1.5", FormatVersion::V1_5);
}

#[test]
fn conformance_1_6() {
    run_suite("conformance/1.6", FormatVersion::V1_6);
}

#[test]
fn conformance_1_7() {
    run_suite("conformance/1.7", FormatVersion::V1_7);
}

#[test]
fn rules_cases_parity() {
    assert!(!RULES.is_empty());
    let path = repo_root().join("packages/terset/tests/rules-cases.json");
    let raw = fs::read_to_string(path).unwrap();
    let cases = JsonValue::parse_json(&raw).unwrap();
    for item in cases.as_array().unwrap() {
        let obj = item.as_object().unwrap();
        let name = obj.get("name").unwrap().as_str().unwrap();
        let text = obj.get("text").unwrap().as_str().unwrap();
        let expected = obj.get("rules").unwrap().as_str().unwrap();
        let actual =
            rules_for(text).unwrap_or_else(|e| panic!("rules_for failed for '{}': {}", name, e));
        assert_eq!(actual, expected, "rules mismatch for '{}'", name);
        assert_single_pass_matches(&decode(text).unwrap(), name);
    }
}

#[test]
fn encoder_rejects_invalid_inputs() {
    assert!(encode(&JsonValue::Null).is_err());
    assert!(encode(&JsonValue::Bool(true)).is_err());
    assert!(encode(&JsonValue::Number(1.0)).is_err());
    assert!(encode(&JsonValue::from("hi")).is_err());
    assert!(encode(&JsonValue::Array(vec![JsonValue::Number(-0.0)])).is_err());
    assert!(encode(&JsonValue::Array(vec![JsonValue::Number(f64::NAN)])).is_err());
    assert!(encode(&JsonValue::Array(vec![JsonValue::Number(f64::INFINITY)])).is_err());
    assert!(encode(&JsonValue::Array(vec![JsonValue::Number(
        f64::NEG_INFINITY
    )]))
    .is_err());

    // Depth 501 must fail
    let mut v = JsonValue::from("leaf");
    for _ in 0..501 {
        let mut o = JsonObject::new();
        o.insert("a", v);
        v = JsonValue::Object(o);
    }
    assert!(encode(&v).is_err());
}

#[test]
fn default_encode_uses_1_7() {
    let raw = fs::read_to_string(repo_root().join("conformance/1.7/cases.json")).unwrap();
    let cases = JsonValue::parse_json(&raw).unwrap();
    for item in cases.as_array().unwrap() {
        let obj = item.as_object().unwrap();
        let input = obj.get("input").unwrap();
        let expected = obj.get("encoded").unwrap().as_str().unwrap();
        assert_eq!(encode(input).unwrap(), expected);
    }
}
