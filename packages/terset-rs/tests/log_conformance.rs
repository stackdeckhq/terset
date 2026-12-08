use std::cell::Cell;

use terset::{
    append_log, create_log, encode_rows_stream, format_log_row, log_rules_for, read_log, rules_for,
    slice_log, ErrorKind, JsonObject, JsonValue, LogColumn, LogError, LogInput, LogOptions,
    WriteColumnType,
};

const MANIFEST: &str = include_str!("../../../conformance/log/manifest.json");
const CASES: &str = include_str!("../../../conformance/log/cases.json");
const REJECTIONS: &str = include_str!("../../../conformance/log/rejections.json");

fn required<'a>(item: &'a JsonObject, key: &str) -> &'a JsonValue {
    item.get(key)
        .unwrap_or_else(|| panic!("missing field {key}"))
}

fn text<'a>(item: &'a JsonObject, key: &str) -> &'a str {
    required(item, key).as_str().unwrap()
}

fn columns(item: &JsonObject) -> Result<Vec<LogColumn>, LogError> {
    required(item, "columns")
        .as_array()
        .unwrap()
        .iter()
        .map(LogColumn::try_from)
        .collect()
}

fn append_fixture(item: &JsonObject) -> Result<String, LogError> {
    let input = if let Some(answer) = item.get("answer") {
        LogInput::Answer(answer.as_str().unwrap())
    } else {
        LogInput::Records(required(item, "records").as_array().unwrap())
    };
    append_log(text(item, "log"), input)
}

#[test]
fn log_version_one_manifest() {
    let value = JsonValue::parse_json(MANIFEST).unwrap();
    let manifest = value.as_object().unwrap();
    assert_eq!(manifest.len(), 2);
    assert_eq!(text(manifest, "profile"), "log");
    assert_eq!(text(manifest, "logVersion"), "1");
}

#[test]
fn all_54_log_cases() {
    let value = JsonValue::parse_json(CASES).unwrap();
    let cases = value.as_array().unwrap();
    assert_eq!(cases.len(), 54);
    for case in cases {
        let item = case.as_object().unwrap();
        let name = text(item, "name");
        let log = text(item, "log");
        let parsed = read_log(log).unwrap_or_else(|err| panic!("{name}: {err}"));
        let columns = columns(item).unwrap();
        let options = LogOptions::try_from(required(item, "options")).unwrap();
        assert_eq!(
            create_log(&columns, Some(&options)).unwrap(),
            format!("{}\n", parsed.header),
            "{name}"
        );
        let records = parsed.records.into_iter().map(JsonValue::Object);
        let streamed = encode_rows_stream(&columns, records, Some(&options))
            .collect::<Result<String, _>>()
            .unwrap();
        assert_eq!(streamed, log, "{name}");
        match text(item, "kind") {
            "read" => {
                let actual = JsonValue::Array(
                    read_log(log)
                        .unwrap()
                        .records
                        .into_iter()
                        .map(JsonValue::Object)
                        .collect(),
                );
                let expected = required(item, "records");
                assert_eq!(actual, *expected, "{name}");
                assert_eq!(
                    actual.to_compact_json(),
                    expected.to_compact_json(),
                    "{name}"
                );
            }
            "append" => {
                let actual = append_fixture(item).unwrap_or_else(|err| panic!("{name}: {err}"));
                assert_eq!(actual, text(item, "expected"), "{name}");
                assert!(actual.starts_with(log), "{name}");
                read_log(&actual).unwrap();
            }
            "slice" => {
                let actual = slice_log(log, required(item, "slice"))
                    .unwrap_or_else(|err| panic!("{name}: {err}"));
                assert_eq!(actual, text(item, "expected"), "{name}");
                read_log(&actual).unwrap();
            }
            kind => panic!("{name}: unknown fixture kind {kind}"),
        }
    }
}

fn reject(item: &JsonObject) -> Result<(), LogError> {
    match text(item, "kind") {
        "create" => {
            let columns = columns(item)?;
            let opts = LogOptions::try_from(required(item, "options"))?;
            create_log(&columns, Some(&opts))?;
        }
        "append" => {
            append_fixture(item)?;
        }
        "slice" => {
            slice_log(text(item, "log"), required(item, "slice"))?;
        }
        "read" => {
            read_log(text(item, "log"))?;
        }
        kind => panic!("unknown rejection kind {kind}"),
    }
    Ok(())
}

#[test]
fn all_136_log_rejections_match_exact_codes() {
    let value = JsonValue::parse_json(REJECTIONS).unwrap();
    let cases = value.as_array().unwrap();
    assert_eq!(cases.len(), 136);
    for case in cases {
        let item = case.as_object().unwrap();
        let name = text(item, "name");
        let err = reject(item).expect_err(name);
        assert_eq!(err.code(), text(item, "error"), "{name}: {err}");
    }
}

#[test]
fn exact_rules_and_dispatch_use_only_the_header() {
    let header = "a.b:string?~id-*=none\tready:boolean\t@log:trim,bool01";
    let first = "The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type.";
    let expected = [
        first,
        "An empty cell means absent, unless its column has a default.",
        "A text cell that starts with a double quote is a JSON string.",
        "Header a.b is field b in object a.",
        "path:type? accepts null.",
        "path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.",
        "path:type=v means a blank cell is v.",
        "With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.",
        "With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.",
    ].join(" ");
    assert_eq!(log_rules_for(header).unwrap(), expected);
    assert_eq!(
        rules_for(&format!("{header}\nthis\ris not a canonical row")).unwrap(),
        expected
    );
    assert_eq!(
        rules_for("n:number\t@log").unwrap(),
        format!("{first} Empty cells mean absent.")
    );
    assert_eq!(
        rules_for("n:number=0\t@log").unwrap(),
        format!("{first} path:type=v means a blank cell is v.")
    );
    for (text, code) in [
        ("n:number\t@log:oops", "header"),
        ("n:number\tn:string\t@log", "schema"),
    ] {
        assert_eq!(rules_for(text).unwrap_err().kind(), ErrorKind::Syntax);
        assert_eq!(log_rules_for(text).unwrap_err().code(), code);
    }
}

#[test]
fn stream_formats_each_row_once_and_after_its_header() {
    let columns = [
        LogColumn::new("message", WriteColumnType::String),
        LogColumn::new("ok", WriteColumnType::Boolean),
    ];
    let options = LogOptions {
        trim_trailing_tabs: true,
        short_booleans: true,
    };
    let data = JsonValue::parse_json(r#"[{"message":"END_ROWS"},{},{"message":"a\tb","ok":true}]"#)
        .unwrap();
    let rows = data.as_array().unwrap();
    assert_eq!(
        format_log_row(&columns, &rows[0], Some(&options)).unwrap(),
        "\"END_ROWS\""
    );
    assert_eq!(
        format_log_row(&columns, &rows[1], Some(&options)).unwrap(),
        ""
    );
    let pulls = Cell::new(0);
    let source = rows.iter().inspect(|_| pulls.set(pulls.get() + 1));
    let header = create_log(&columns, Some(&options)).unwrap();
    let mut stream = encode_rows_stream(&columns, source, Some(&options));
    assert_eq!(stream.next().unwrap().unwrap(), header);
    assert_eq!(pulls.get(), 0);
    let first = stream.next().unwrap().unwrap();
    assert_eq!(first, "\"END_ROWS\"\n");
    assert_eq!(pulls.get(), 1);
    let rest = stream.collect::<Result<String, _>>().unwrap();
    assert_eq!(
        header.clone() + &first + &rest,
        append_log(&header, LogInput::Records(rows)).unwrap()
    );
    assert_eq!(pulls.get(), rows.len());
}

#[test]
fn stream_reports_record_error_midway_and_ends() {
    let columns = [LogColumn::new("n", WriteColumnType::Number)];
    let data = JsonValue::parse_json(r#"[{"n":1},{"n":"bad"},{"n":2}]"#).unwrap();
    let rows = data.as_array().unwrap();
    let mut stream = encode_rows_stream(&columns, rows.iter(), None);
    assert_eq!(stream.next().unwrap().unwrap(), "n:number\t@log\n");
    assert_eq!(stream.next().unwrap().unwrap(), "1\n");
    assert_eq!(stream.next().unwrap().unwrap_err().code(), "record");
    assert!(stream.next().is_none());
}
