//! `decode_serde` must keep object keys in document order for downstream users.
//!
//! The dev-dependency on `serde_json` turns on `preserve_order`, and Cargo merges
//! features across a build, so the runtime test alone cannot catch a missing
//! feature on the published dependency. The manifest test reads `[dependencies]`
//! directly so a downstream build gets the same key order as these tests.

/// The value of `key` in one `[section]` of a Cargo manifest, as written.
fn manifest_entry<'a>(manifest: &'a str, section: &str, key: &str) -> Option<&'a str> {
    let header = format!("[{section}]");
    let mut inside = false;
    for line in manifest.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            inside = line == header;
            continue;
        }
        if !inside {
            continue;
        }
        let Some((name, value)) = line.split_once('=') else {
            continue;
        };
        if name.trim() == key {
            return Some(value.trim());
        }
    }
    None
}

#[test]
fn published_serde_json_dependency_preserves_key_order() {
    let manifest = include_str!("../Cargo.toml");
    let entry = manifest_entry(manifest, "dependencies", "serde_json")
        .expect("[dependencies] must declare serde_json");
    assert!(
        entry.contains("optional = true"),
        "serde_json must stay optional behind the serde feature: {entry}"
    );
    assert!(
        entry.contains("\"preserve_order\""),
        "[dependencies] serde_json must enable preserve_order, or decode_serde sorts keys for downstream users: {entry}"
    );
}

#[cfg(feature = "serde")]
#[test]
fn decode_serde_keeps_document_key_order() {
    use terset::{decode_serde, encode_serde, EncodeOptions};

    let json: serde_json::Value =
        serde_json::from_str(r#"{"zeta":1,"alpha":[{"mid":"x","beta":2,"aa":true}],"m":null}"#)
            .unwrap();
    let text = encode_serde(&json, EncodeOptions::default()).unwrap();
    let decoded = decode_serde(&text).unwrap();
    assert_eq!(
        serde_json::to_string(&decoded).unwrap(),
        r#"{"zeta":1,"alpha":[{"mid":"x","beta":2,"aa":true}],"m":null}"#
    );
}
