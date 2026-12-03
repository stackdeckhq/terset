use std::collections::HashSet;

use crate::error::Error;
use crate::json::{parse_json_string_literal, stringify_json_string};
use crate::value::{JsonObject, JsonString, JsonValue};

pub(crate) const MAX_JSON_DEPTH: usize = 500;
pub(crate) const MAX_ENTRY_SEGMENTS: usize = 8;
pub(crate) const MAX_HEADER_SEGMENTS: usize = 8;
pub(crate) const MAX_CHILD_DEPTH: usize = 3;
pub(crate) const NAMED_MARKER: &str = "name=value";
pub(crate) const CHILD_SUFFIX: &str = "[]";
pub(crate) const CHILD_TAG: &str = "\t ";

#[inline]
pub(crate) fn is_key_start(b: u8) -> bool {
    b.is_ascii_alphabetic() || b == b'_' || b == b'$'
}

#[inline]
pub(crate) fn is_key_continue(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'_' | b'$' | b'.' | b'-')
}

/// Matches `^[A-Za-z_$][A-Za-z0-9_$.-]*$`.
#[inline]
pub(crate) fn is_simple_key(s: &str) -> bool {
    let bytes = s.as_bytes();
    if bytes.is_empty() || !is_key_start(bytes[0]) {
        return false;
    }
    bytes[1..].iter().all(|&b| is_key_continue(b))
}

/// Matches `is_simple_key(s) && !s.contains('.')`.
#[inline]
pub(crate) fn is_simple_segment(s: &str) -> bool {
    let bytes = s.as_bytes();
    if bytes.is_empty() || !is_key_start(bytes[0]) {
        return false;
    }
    bytes[1..].iter().all(|&b| b != b'.' && is_key_continue(b))
}

#[inline]
pub(crate) fn is_simple_segment_json(s: &JsonString) -> bool {
    s.as_str().is_some_and(is_simple_segment)
}

#[inline]
pub(crate) fn is_edge_whitespace(c: char) -> bool {
    matches!(
        c,
        '\u{0009}'..='\u{000D}'
            | '\u{0020}'
            | '\u{00A0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200A}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202F}'
            | '\u{205F}'
            | '\u{3000}'
            | '\u{FEFF}'
    )
}

#[inline]
pub(crate) fn is_trouble_char(c: char) -> bool {
    (c as u32) <= 0x1f || matches!(c, '\u{007F}' | '\u{0085}' | '\u{2028}' | '\u{2029}')
}

/// Returns `true` if a `&str` is safe as a bare id or entry key (nonempty, no edge whitespace, no trouble chars).
pub(crate) fn safe_id(text: &str) -> bool {
    if text.is_empty() {
        return false;
    }
    let first = text.chars().next().unwrap();
    let last = text.chars().next_back().unwrap();
    if is_edge_whitespace(first) || is_edge_whitespace(last) {
        return false;
    }
    !text.chars().any(is_trouble_char)
}

/// Returns `true` if a `JsonString` is safe as a bare id (lone surrogates are never safe).
#[inline]
pub(crate) fn safe_id_json(text: &JsonString) -> bool {
    text.as_str().is_some_and(safe_id)
}

/// Matches `^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$`.
pub(crate) fn is_number_like(text: &str) -> bool {
    let bytes = text.as_bytes();
    let len = bytes.len();
    if len == 0 {
        return false;
    }
    let mut i = 0;
    if bytes[i] == b'+' || bytes[i] == b'-' {
        i += 1;
        if i == len {
            return false;
        }
    }
    let mut has_digits = false;
    while i < len && bytes[i].is_ascii_digit() {
        has_digits = true;
        i += 1;
    }
    if i < len && bytes[i] == b'.' {
        i += 1;
        let mut frac_digits = false;
        while i < len && bytes[i].is_ascii_digit() {
            frac_digits = true;
            i += 1;
        }
        if !has_digits && !frac_digits {
            return false;
        }
    } else if !has_digits {
        return false;
    }
    if i < len && (bytes[i] == b'e' || bytes[i] == b'E') {
        i += 1;
        if i < len && (bytes[i] == b'+' || bytes[i] == b'-') {
            i += 1;
        }
        let mut exp_digits = false;
        while i < len && bytes[i].is_ascii_digit() {
            exp_digits = true;
            i += 1;
        }
        if !exp_digits {
            return false;
        }
    }
    i == len
}

#[inline]
pub(crate) fn is_reserved_word(text: &str) -> bool {
    matches!(
        text,
        "true" | "false" | "null" | "undefined" | "NaN" | "Infinity" | "-Infinity"
    )
}

/// Returns `true` if `text` can be written as a bare string cell.
pub(crate) fn is_bare(text: &str) -> bool {
    if !safe_id(text) {
        return false;
    }
    let first = text.as_bytes()[0];
    if matches!(first, b'"' | b'{' | b'[') {
        return false;
    }
    if (first.is_ascii_digit() || matches!(first, b'-' | b'+' | b'.')) && is_number_like(text) {
        return false;
    }
    !is_reserved_word(text)
}

#[inline]
pub(crate) fn is_bare_json(text: &JsonString) -> bool {
    text.as_str().is_some_and(is_bare)
}

/// Scans a quoted key starting at byte offset `start` (which must point to `"`).
/// Returns the byte index just past the closing `"`, or `None`.
pub(crate) fn quoted_end(text: &str, start: usize) -> Option<usize> {
    let bytes = text.as_bytes();
    if bytes.get(start) != Some(&b'"') {
        return None;
    }
    let mut i = start + 1;
    while i < bytes.len() {
        let b = bytes[i];
        if b == b'"' {
            return Some(i + 1);
        }
        if b == b'\\' {
            i += 1;
            if i >= bytes.len() {
                return None;
            }
            let ch = text[i..].chars().next()?;
            if matches!(ch, '\n' | '\r' | '\u{2028}' | '\u{2029}') {
                return None;
            }
            i += ch.len_utf8();
        } else {
            i += 1;
        }
    }
    None
}

pub(crate) struct EntryMatch<'a> {
    pub keys: Vec<&'a str>,
    pub list_count: Option<&'a str>,
    pub keyed_count: Option<&'a str>,
    pub rest: &'a str,
}

/// Matches a root entry line or lookalike.
pub(crate) fn match_entry<'a>(text: &'a str, paths: bool) -> Result<Option<EntryMatch<'a>>, Error> {
    let bytes = text.as_bytes();
    let mut keys = Vec::new();
    let mut start = 0;
    loop {
        if start >= bytes.len() {
            return Ok(None);
        }
        let end = if bytes[start] == b'"' {
            match quoted_end(text, start) {
                Some(e) => e,
                None => return Ok(None),
            }
        } else if is_key_start(bytes[start]) {
            let mut e = start + 1;
            while e < bytes.len() && is_key_continue(bytes[e]) {
                e += 1;
            }
            e
        } else {
            return Ok(None);
        };
        keys.push(&text[start..end]);
        if !paths || bytes.get(end) != Some(&b'/') {
            let tail = &text[end..];
            let tail_bytes = tail.as_bytes();
            let mut pos = 0;
            let mut list_count = None;
            let mut keyed_count = None;
            if tail_bytes.first() == Some(&b'[') {
                pos = 1;
                let digits_start = pos;
                while pos < tail_bytes.len() && tail_bytes[pos].is_ascii_digit() {
                    pos += 1;
                }
                if pos > digits_start && tail_bytes.get(pos) == Some(&b']') {
                    list_count = Some(&tail[digits_start..pos]);
                    pos += 1;
                } else {
                    return Ok(None);
                }
            } else if tail_bytes.first() == Some(&b'{') {
                pos = 1;
                let digits_start = pos;
                while pos < tail_bytes.len() && tail_bytes[pos].is_ascii_digit() {
                    pos += 1;
                }
                if pos > digits_start && tail_bytes.get(pos) == Some(&b'}') {
                    keyed_count = Some(&tail[digits_start..pos]);
                    pos += 1;
                } else {
                    return Ok(None);
                }
            }
            if tail_bytes.get(pos) != Some(&b':') {
                return Ok(None);
            }
            return Ok(Some(EntryMatch {
                keys,
                list_count,
                keyed_count,
                rest: &tail[pos + 1..],
            }));
        }
        if keys.len() == MAX_ENTRY_SEGMENTS {
            return Err(Error::syntax("Maximum entry path is 8 segments."));
        }
        start = end + 1;
    }
}

/// Returns `true` if `text` looks like a single-key root entry line.
pub(crate) fn is_entry_lookalike(text: &str) -> bool {
    matches!(match_entry(text, false), Ok(Some(_)))
}

/// Formats a key using bare syntax when valid, otherwise JSON string.
pub(crate) fn key_text(key: &JsonString) -> String {
    if let Some(s) = key.as_str() {
        if is_simple_key(s) {
            return s.to_owned();
        }
    }
    stringify_json_string(key)
}

/// Decodes a bare or JSON-quoted key.
pub(crate) fn read_key(text: &str) -> Result<JsonString, Error> {
    if is_simple_key(text) {
        return Ok(JsonString::from(text));
    }
    if !text.starts_with('"') {
        return Err(Error::syntax("Invalid field name."));
    }
    parse_json_string_literal(text, false)
}

/// Sets a unique key on `target`, rejecting duplicates.
pub(crate) fn set_unique(
    target: &mut JsonObject,
    key: JsonString,
    value: JsonValue,
) -> Result<(), Error> {
    if target.contains_json_key(&key) {
        return Err(Error::syntax(format!("Duplicate key {}.", key)));
    }
    target.push_unique(key, value);
    Ok(())
}

/// Sets a nested path on `target`, creating intermediate objects as needed.
pub(crate) fn set_path(
    mut target: &mut JsonObject,
    path: &[JsonString],
    value: JsonValue,
) -> Result<(), Error> {
    if path.is_empty() {
        return Err(Error::syntax("Empty column path."));
    }
    for (idx, key) in path.iter().enumerate() {
        if idx == path.len() - 1 {
            set_unique(target, key.clone(), value)?;
            return Ok(());
        }
        if !target.contains_json_key(key) {
            target.push_unique(key.clone(), JsonValue::Object(JsonObject::new()));
        }
        match target.get_json_mut(key) {
            Some(JsonValue::Object(nested)) => {
                target = nested;
            }
            _ => return Err(Error::syntax("Conflicting column paths.")),
        }
    }
    Ok(())
}

/// Sets a root or path entry on `target`, tracking path-created parent objects by their key paths
/// so complete entries cannot collide with path-built parent objects.
pub(crate) fn set_entry_path(
    mut target: &mut JsonObject,
    path: &[JsonString],
    value: JsonValue,
    parent_paths: &mut HashSet<Vec<JsonString>>,
) -> Result<(), Error> {
    if path.is_empty() {
        return Err(Error::syntax("Expected root field."));
    }
    let mut prefix = Vec::with_capacity(path.len());
    for key in &path[..path.len() - 1] {
        prefix.push(key.clone());
        if !target.contains_json_key(key) {
            target.push_unique(key.clone(), JsonValue::Object(JsonObject::new()));
            parent_paths.insert(prefix.clone());
        } else if !parent_paths.contains(&prefix) {
            return Err(Error::syntax("Duplicate or conflicting entry path."));
        }
        match target.get_json_mut(key) {
            Some(JsonValue::Object(nested)) => {
                target = nested;
            }
            _ => return Err(Error::syntax("Duplicate or conflicting entry path.")),
        }
    }
    let last = path.last().unwrap();
    prefix.push(last.clone());
    if target.contains_json_key(last) && (path.len() > 1 || parent_paths.contains(&prefix)) {
        return Err(Error::syntax("Duplicate or conflicting entry path."));
    }
    set_unique(target, last.clone(), value)
}
