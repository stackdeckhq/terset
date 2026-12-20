use std::fs;
use std::path::PathBuf;

use terset::{
    iter_rows, read_rows, write_prompt, JsonValue, WriteColumn, WriteColumnType, WriteDefault,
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

fn parse_columns(val: &JsonValue) -> Result<Vec<WriteColumn>, ()> {
    let arr = val.as_array().ok_or(())?;
    let mut cols = Vec::with_capacity(arr.len());
    for item in arr {
        let obj = item.as_object().ok_or(())?;
        let path = obj.get("path").and_then(JsonValue::as_str).ok_or(())?;
        let type_str = obj.get("type").and_then(JsonValue::as_str).ok_or(())?;
        let kind = match type_str {
            "string" => WriteColumnType::String,
            "number" => WriteColumnType::Number,
            "boolean" => WriteColumnType::Boolean,
            _ => return Err(()),
        };
        cols.push(WriteColumn::new(path, kind));
    }
    Ok(cols)
}

#[test]
fn boolean_options() {
    let prompts: serde_json::Value = serde_json::from_str(include_str!(
        "../../../conformance/write-profile/boolean-prompts.json"
    ))
    .unwrap();
    let cols = [WriteColumn::new("active", WriteColumnType::Boolean)
        .with_default(WriteDefault::Boolean(false))];
    for compact in [false, true] {
        let template = prompts[if compact { "compact" } else { "full" }]
            .as_str()
            .unwrap();
        let end = if compact { "---" } else { "END_ROWS" };
        for short in [false, true] {
            let opts = WriteOptions {
                compact,
                short_booleans: Some(short),
                ..Default::default()
            };
            let word = if short { "1/0" } else { "true or false" };
            assert_eq!(
                write_prompt(&cols, Some(&opts)).unwrap(),
                template.replace("{boolean}", word)
            );
            let read = |cell: &str| read_rows(&format!("{cell}\n{end}"), &cols, Some(&opts));
            for (literal, digit) in [("true", "1"), ("false", "0")] {
                let rows = read(literal).unwrap();
                if short {
                    assert_eq!(read(digit).unwrap(), rows);
                } else {
                    assert!(read(digit).is_err());
                }
            }
        }
    }
}

#[test]
fn write_profile_conformance_cases() {
    let dir = repo_root().join("conformance/write-profile");
    let raw = fs::read_to_string(dir.join("cases.json")).unwrap();
    let cases = JsonValue::parse_json(&raw).unwrap();

    for case in cases.as_array().unwrap() {
        let obj = case.as_object().unwrap();
        let name = obj.get("name").unwrap().as_str().unwrap();
        let cols = parse_columns(obj.get("columns").unwrap()).unwrap();
        let text = obj.get("text").unwrap().as_str().unwrap();
        let expected_records: Vec<JsonValue> =
            obj.get("records").unwrap().as_array().unwrap().to_vec();

        let prompt = write_prompt(&cols, None).unwrap();
        assert!(
            prompt.contains("END_ROWS"),
            "prompt missing END_ROWS for {}",
            name
        );

        let actual: Vec<JsonValue> = read_rows(text, &cols, None)
            .unwrap_or_else(|e| panic!("[{}] read_rows failed: {}", name, e))
            .into_iter()
            .map(JsonValue::Object)
            .collect();
        assert_eq!(actual, expected_records, "[{}] read_rows mismatch", name);

        // Streaming parity: split into 1-char chunks and 3-char chunks
        let chars: Vec<String> = text.chars().map(|c| c.to_string()).collect();
        let streamed: Vec<JsonValue> = iter_rows(chars, &cols, None)
            .unwrap()
            .map(|r| {
                JsonValue::Object(r.unwrap_or_else(|e| panic!("[{}] stream failed: {}", name, e)))
            })
            .collect();
        assert_eq!(
            streamed, expected_records,
            "[{}] iter_rows 1-char mismatch",
            name
        );

        let chunked: Vec<String> = text
            .chars()
            .collect::<Vec<_>>()
            .chunks(3)
            .map(|c| c.iter().collect())
            .collect();
        let streamed3: Vec<JsonValue> = iter_rows(chunked, &cols, None)
            .unwrap()
            .map(|r| JsonValue::Object(r.unwrap()))
            .collect();
        assert_eq!(
            streamed3, expected_records,
            "[{}] iter_rows 3-char mismatch",
            name
        );
    }
}

#[test]
fn write_profile_conformance_rejections() {
    let dir = repo_root().join("conformance/write-profile");
    let raw = fs::read_to_string(dir.join("rejections.json")).unwrap();
    let cases = JsonValue::parse_json(&raw).unwrap();

    for case in cases.as_array().unwrap() {
        let obj = case.as_object().unwrap();
        let name = obj.get("name").unwrap().as_str().unwrap();
        let cols = match parse_columns(obj.get("columns").unwrap()) {
            Ok(c) => c,
            Err(()) => continue, // Invalid type not expressible in typed Rust enum
        };
        let text = obj.get("text").unwrap().as_str().unwrap();
        assert!(
            read_rows(text, &cols, None).is_err(),
            "[{}] read_rows unexpectedly accepted: {:?}",
            name,
            text
        );
        if let Ok(stream) = iter_rows([text], &cols, None) {
            let res: Result<Vec<_>, _> = stream.collect();
            assert!(
                res.is_err(),
                "[{}] iter_rows unexpectedly accepted: {:?}",
                name,
                text
            );
        }
    }
}

#[test]
fn write_profile_v2_compact_and_column_extras() {
    let cols = vec![
        WriteColumn::new("id", WriteColumnType::String).with_prefix("ORD-"),
        WriteColumn::new("status", WriteColumnType::String)
            .with_default(WriteDefault::String("open".to_owned())),
        WriteColumn::new("active", WriteColumnType::Boolean),
        WriteColumn::new("note", WriteColumnType::String).with_nullable(true),
    ];
    let opts = WriteOptions::compact();
    let prompt = write_prompt(&cols, Some(&opts)).unwrap();
    assert!(prompt.starts_with("Output TSV rows (no header), then ---."));
    assert!(prompt.contains("id (str; omit ORD-*)"));
    assert!(prompt.contains("status (str; blank=open)"));
    assert!(prompt.contains("active (1/0)"));
    assert!(prompt.contains("note (str; nullable)"));
    assert!(prompt.ends_with("\nid\tstatus\tactive\tnote"));

    let answer = "100\t\t1\tnull\n101\tclosed\t0\n---\n";
    let rows = read_rows(answer, &cols, Some(&opts)).unwrap();
    assert_eq!(rows.len(), 2);
    assert_eq!(rows[0].get("id").unwrap().as_str(), Some("ORD-100"));
    assert_eq!(rows[0].get("status").unwrap().as_str(), Some("open"));
    assert_eq!(rows[0].get("active").unwrap().as_bool(), Some(true));
    assert!(rows[0].get("note").unwrap().is_null());

    assert_eq!(rows[1].get("id").unwrap().as_str(), Some("ORD-101"));
    assert_eq!(rows[1].get("status").unwrap().as_str(), Some("closed"));
    assert_eq!(rows[1].get("active").unwrap().as_bool(), Some(false));
    assert!(rows[1].get("note").is_none());

    // Stream parity
    let streamed: Vec<_> = iter_rows(
        ["100\t\t1\t", "null\n101\tclosed\t0\n", "---"],
        &cols,
        Some(&opts),
    )
    .unwrap()
    .map(|r| r.unwrap())
    .collect();
    assert_eq!(streamed, rows);
}

#[cfg(feature = "serde")]
#[test]
fn serde_json_roundtrip() {
    use terset::{decode_serde, encode_serde, EncodeOptions};

    let input = serde_json::json!({
        "users": [
            {"id": "u1", "role": "admin", "score": 10},
            {"id": "u2", "role": "admin", "score": 20},
            {"id": "u3", "role": "admin", "score": 30},
            {"id": "u4", "role": "admin", "score": 40}
        ]
    });
    let encoded = encode_serde(&input, EncodeOptions::default()).unwrap();
    let decoded = decode_serde(&encoded).unwrap();
    assert_eq!(decoded, input);
}

#[test]
fn provisional_rows_before_truncation() {
    let cols = [WriteColumn::new("label", WriteColumnType::String)];
    for compact in [false, true] {
        let opts = WriteOptions {
            compact,
            ..Default::default()
        };
        for fenced in [false, true] {
            let eof = std::cell::Cell::new(false);
            let chunks = fenced
                .then_some("```tsv\n")
                .into_iter()
                .chain(["pear\n"])
                .chain(fenced.then_some(if compact { "---\n" } else { "END_ROWS\n" }))
                .chain(std::iter::from_fn(|| {
                    eof.set(true);
                    None
                }));
            let mut rows = iter_rows(chunks, &cols, Some(&opts)).unwrap();
            let row = rows.next().unwrap().unwrap();
            assert_eq!(row.get("label").unwrap().as_str(), Some("pear"));
            assert!(!eof.get());
            assert_eq!(
                rows.next().unwrap().unwrap_err().kind(),
                terset::ErrorKind::WriteProfile
            );
            assert!(eof.get());
        }
    }
}
