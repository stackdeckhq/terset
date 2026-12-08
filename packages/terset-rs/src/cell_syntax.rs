use crate::entry_syntax::{
    is_bare, is_bare_json, is_number_like, is_simple_segment, quoted_end, read_key, set_unique,
    MAX_JSON_DEPTH,
};
use crate::error::{Error, ErrorKind};
use crate::format17_inline::read_inline;
use crate::json::{format_js_number, parse_json_at_depth, stringify_json, stringify_json_string};
use crate::value::{JsonObject, JsonString, JsonValue};

/// Bitmask of rule features detected in a canonical Terset document.
#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct RuleFeatures(u32);

impl RuleFeatures {
    pub const TABLE: u32 = 1 << 0;
    pub const EMPTY: u32 = 1 << 1;
    pub const NAMED: u32 = 1 << 2;
    pub const BREAK_ROW: u32 = 1 << 3;
    pub const QUOTED: u32 = 1 << 4;
    pub const JSON: u32 = 1 << 5;
    pub const ID: u32 = 1 << 6;
    pub const KEYED: u32 = 1 << 7;
    pub const NESTED: u32 = 1 << 8;
    pub const PATH: u32 = 1 << 9;
    pub const LABELED_CELL: u32 = 1 << 10;
    pub const CHILD: u32 = 1 << 11;
    pub const CHILD_TAG: u32 = 1 << 12;
    pub const CONST_COL: u32 = 1 << 13;
    pub const SEQ_COL: u32 = 1 << 14;
    pub const TEMPLATE_COL: u32 = 1 << 15;
    pub const DEFAULT_COL: u32 = 1 << 16;
    pub const NULLABLE_NESTED: u32 = 1 << 17;
    pub const TEMPLATE_ONE: u32 = 1 << 18;
    pub const TEMPLATE_MID: u32 = 1 << 19;
    pub const INLINE: u32 = 1 << 20;
    pub const ISO: u32 = 1 << 21;
    pub const DICT: u32 = 1 << 22;

    #[inline]
    pub fn add(&mut self, flag: u32) {
        self.0 |= flag;
    }

    #[inline]
    pub fn has(&self, flag: u32) -> bool {
        (self.0 & flag) != 0
    }

    pub fn to_rules_string(self) -> String {
        let mut parts: Vec<&'static str> = Vec::new();
        for &(flag, sentence) in FITTED_RULES {
            if self.has(flag) {
                parts.push(sentence);
            }
        }
        parts.join(" ")
    }
}

pub(crate) const FITTED_RULES: &[(u32, &str)] = &[
    (RuleFeatures::TABLE, "Tables use tab-separated headers and rows."),
    (RuleFeatures::EMPTY, "Empty cells mean absent."),
    (RuleFeatures::NAMED, "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent."),
    (RuleFeatures::BREAK_ROW, "A row with fewer cells than the header lists all its fields as name=value."),
    (RuleFeatures::QUOTED, "JSON quotes distinguish numeric, boolean or null text from scalars."),
    (RuleFeatures::JSON, "Nested cells use JSON."),
    (RuleFeatures::ID, "A leading bare id header marks string IDs."),
    (RuleFeatures::KEYED, "name{N} has N entries; the @key column holds each entry's key and is not a field."),
    (RuleFeatures::NESTED, "Header a.b is field b in object a."),
    (RuleFeatures::PATH, "Key a/b is field b in object a."),
    (RuleFeatures::LABELED_CELL, "A cell written as name=value under its own column belongs to that column."),
    (RuleFeatures::CHILD, "For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent\u{2019}s list cell."),
    (RuleFeatures::CHILD_TAG, "With several child columns, a tab and space mark the child field before its rows."),
    (RuleFeatures::CONST_COL, "col==v is constant for all rows (omitted)."),
    (RuleFeatures::SEQ_COL, "col+=s[,d] generates a sequence by d (default +1, omitted)."),
    (RuleFeatures::TEMPLATE_COL, "col~p*s (or col~p*m*s with left|right) wraps cells as text."),
    (RuleFeatures::DEFAULT_COL, "col=v sets blank default v."),
    (RuleFeatures::NULLABLE_NESTED, "a?.b=null sets a to null."),
];

/// The full rules for the legacy baseline format. Use [`crate::rules_for`] for child tables, 1.6 modifiers and 1.7 syntax.
pub const RULES: &str = "Tables use tab-separated headers and rows. Empty cells mean absent. After the header columns, a row lists its other fields as name=value. A field a row does not list is absent. A row with fewer cells than the header lists all its fields as name=value. JSON quotes distinguish numeric, boolean or null text from scalars. Nested cells use JSON. A leading bare id header marks string IDs. name{N} has N entries; the @key column holds each entry's key and is not a field. Header a.b is field b in object a. Key a/b is field b in object a. A cell written as name=value under its own column belongs to that column.";

/// Encodes a single `JsonValue` as an ordinary Terset cell.
pub(crate) fn encode_cell(value: &JsonValue) -> String {
    match value {
        JsonValue::String(s) => {
            if is_bare_json(s) {
                s.as_str().unwrap().to_owned()
            } else {
                stringify_json_string(s)
            }
        }
        JsonValue::Number(n) => format_js_number(*n),
        JsonValue::Bool(b) => if *b { "true" } else { "false" }.to_owned(),
        JsonValue::Null => "null".to_owned(),
        JsonValue::Array(_) | JsonValue::Object(_) => stringify_json(value),
    }
}

/// Validates a `JsonValue` tree for depth (<= 500) and finite non-negative-zero numbers.
pub(crate) fn validate_value(
    value: &JsonValue,
    depth: usize,
    syntax_err: bool,
) -> Result<(), Error> {
    if depth > MAX_JSON_DEPTH {
        return Err(Error::depth_limit());
    }
    match value {
        JsonValue::Null | JsonValue::Bool(_) | JsonValue::String(_) => Ok(()),
        JsonValue::Number(n) => {
            if !n.is_finite() || (*n == 0.0 && n.is_sign_negative()) {
                let msg = "Numbers must be finite and must not be negative zero.";
                return Err(if syntax_err {
                    Error::syntax(msg)
                } else {
                    Error::invalid_input(msg)
                });
            }
            Ok(())
        }
        JsonValue::Array(arr) => {
            for item in arr {
                validate_value(item, depth + 1, syntax_err)?;
            }
            Ok(())
        }
        JsonValue::Object(obj) => {
            for (_, v) in obj.iter() {
                validate_value(v, depth + 1, syntax_err)?;
            }
            Ok(())
        }
    }
}

/// Decodes a single non-empty ordinary Terset cell.
pub(crate) fn read_cell(
    text: &str,
    depth: usize,
    features: Option<&mut RuleFeatures>,
) -> Result<JsonValue, Error> {
    if text.is_empty() {
        return Err(Error::syntax(
            "Empty values are allowed only as absent table cells.",
        ));
    }
    let bytes = text.as_bytes();
    let first = bytes[0];
    // Fast path for non-negative integers up to 15 digits.
    if first.is_ascii_digit() && bytes.len() <= 15 {
        if text == "0" {
            if depth > MAX_JSON_DEPTH {
                return Err(Error::depth_limit());
            }
            return Ok(JsonValue::Number(0.0));
        }
        if first != b'0' && bytes[1..].iter().all(|b| b.is_ascii_digit()) {
            if depth > MAX_JSON_DEPTH {
                return Err(Error::depth_limit());
            }
            let n: f64 = text.parse().map_err(|_| Error::syntax("Invalid number."))?;
            return Ok(JsonValue::Number(n));
        }
    }
    if matches!(first, b'{' | b'[') {
        let value = match parse_json_at_depth(text, depth) {
            Ok(value) => value,
            Err(error) if error.kind() == ErrorKind::Syntax => {
                let (value, bare_words) = read_inline(text, depth)?;
                if bare_words {
                    if let Some(features) = features {
                        features.add(RuleFeatures::INLINE);
                    }
                }
                value
            }
            Err(error) => return Err(error),
        };
        validate_value(&value, depth, true)?;
        return Ok(value);
    }
    if first == b'"'
        || matches!(text, "true" | "false" | "null")
        || ((first.is_ascii_digit() || matches!(first, b'-' | b'+' | b'.')) && is_number_like(text))
    {
        let value = parse_json_at_depth(text, depth)?;
        validate_value(&value, depth, true)?;
        return Ok(value);
    }
    if !is_bare(text) {
        return Err(Error::syntax("Invalid bare text."));
    }
    if depth > MAX_JSON_DEPTH {
        return Err(Error::depth_limit());
    }
    Ok(JsonValue::String(JsonString::from(text)))
}

#[inline]
pub(crate) fn note_cell(raw: &str, features: Option<&mut RuleFeatures>) {
    if let Some(f) = features {
        if raw.is_empty() {
            f.add(RuleFeatures::EMPTY);
        } else if raw.starts_with('"') {
            f.add(RuleFeatures::QUOTED);
        } else if raw.starts_with('{') || raw.starts_with('[') {
            f.add(RuleFeatures::JSON);
        }
    }
}

fn read_named_cell(text: &str) -> Result<(JsonString, &str), Error> {
    let end = if text.starts_with('"') {
        quoted_end(text, 0).ok_or_else(|| Error::syntax("Invalid field name."))?
    } else {
        let eq = text
            .find('=')
            .ok_or_else(|| Error::syntax("Expected name=value cell."))?;
        if !is_simple_segment(&text[..eq]) {
            return Err(Error::syntax("Invalid field name."));
        }
        eq
    };
    if text.as_bytes().get(end) != Some(&b'=') {
        return Err(Error::syntax("Expected name=value cell."));
    }
    let key = read_key(&text[..end])?;
    Ok((key, &text[end + 1..]))
}

pub(crate) fn read_named_fields(
    cells: &[&str],
    start: usize,
    row: &mut JsonObject,
    row_depth: usize,
    mut features: Option<&mut RuleFeatures>,
) -> Result<(), Error> {
    for &raw_cell in cells.iter().skip(start) {
        let (key, raw) = read_named_cell(raw_cell)?;
        note_cell(raw, features.as_deref_mut());
        let val = read_cell(raw, row_depth + 1, features.as_deref_mut())?;
        set_unique(row, key, val)?;
    }
    Ok(())
}
