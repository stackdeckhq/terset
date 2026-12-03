use std::collections::{BTreeMap, HashMap};

use crate::entry_syntax::{
    is_edge_whitespace, is_simple_segment, is_trouble_char, quoted_end, read_key, safe_id,
};
use crate::error::Error;
use crate::json::{parse_json_string_literal, stringify_json, stringify_json_str};
use crate::value::{JsonString, JsonValue};

const MAX_SAFE_INTEGER: i64 = 9_007_199_254_740_991;

#[derive(Debug, Clone)]
pub(crate) enum ColumnModifier {
    None,
    Const {
        value: JsonValue,
        encoded: String,
    },
    SeqInt {
        start: i64,
        step: i64,
    },
    SeqStr {
        prefix: String,
        start: i64,
        pad: usize,
        suffix: String,
        step: i64,
        start_text: String,
    },
    SeqIso {
        start_ms: i64,
        step_ms: i64,
        start_text: String,
        step_label: String,
    },
    Template {
        prefix: String,
        mid: Option<String>,
        suffix: String,
        default_inner: Option<JsonString>,
        default_raw: Option<String>,
    },
    Default {
        value: JsonValue,
        encoded: String,
    },
}

impl ColumnModifier {
    #[inline]
    pub fn is_none(&self) -> bool {
        matches!(self, Self::None)
    }

    #[inline]
    pub fn is_hoisted(&self) -> bool {
        matches!(
            self,
            Self::Const { .. } | Self::SeqInt { .. } | Self::SeqStr { .. } | Self::SeqIso { .. }
        )
    }
}

pub(crate) const TIME_UNITS: &[(&str, i64)] = &[
    ("d", 86_400_000),
    ("h", 3_600_000),
    ("m", 60_000),
    ("s", 1_000),
    ("ms", 1),
];

/// Returns byte index of the first forbidden template affix character, or `None`.
pub(crate) fn find_template_forbidden(text: &str) -> Option<usize> {
    for (idx, ch) in text.char_indices() {
        if is_trouble_char(ch) || matches!(ch, '*' | '=' | '~') {
            return Some(idx);
        }
    }
    None
}

/// Checks `^-?(?:0|[1-9]\d*)$`.
pub(crate) fn is_int_str(text: &str) -> bool {
    let bytes = text.as_bytes();
    if bytes.is_empty() {
        return false;
    }
    let rest = if bytes[0] == b'-' { &bytes[1..] } else { bytes };
    if rest.is_empty() {
        return false;
    }
    if rest.len() == 1 {
        return rest[0].is_ascii_digit();
    }
    rest[0] >= b'1' && rest[0] <= b'9' && rest[1..].iter().all(|b| b.is_ascii_digit())
}

#[inline]
fn is_leap_year(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

#[inline]
fn days_in_month(year: i64, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if is_leap_year(year) {
                29
            } else {
                28
            }
        }
        _ => 0,
    }
}

/// Howard Hinnant's civil-to-days algorithm (days since 1970-01-01).
fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = (y - era * 400) as u64;
    let mp = if m > 2 { m - 3 } else { m + 9 } as u64;
    let doy = (153 * mp + 2) / 5 + (d as u64) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + (doe as i64) - 719_468
}

/// Howard Hinnant's days-to-civil algorithm.
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    (y, m as u32, d as u32)
}

/// Matches `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$` and returns epoch ms if valid.
pub(crate) fn parse_iso_utc(text: &str) -> Option<i64> {
    let b = text.as_bytes();
    if b.len() != 24 {
        return None;
    }
    if b[4] != b'-'
        || b[7] != b'-'
        || b[10] != b'T'
        || b[13] != b':'
        || b[16] != b':'
        || b[19] != b'.'
        || b[23] != b'Z'
    {
        return None;
    }
    let parse_u = |slice: &[u8]| -> Option<u32> {
        let mut v = 0u32;
        for &c in slice {
            if !c.is_ascii_digit() {
                return None;
            }
            v = v * 10 + (c - b'0') as u32;
        }
        Some(v)
    };
    let year = parse_u(&b[0..4])? as i64;
    let month = parse_u(&b[5..7])?;
    let day = parse_u(&b[8..10])?;
    let hour = parse_u(&b[11..13])?;
    let min = parse_u(&b[14..16])?;
    let sec = parse_u(&b[17..19])?;
    let ms = parse_u(&b[20..23])?;
    if !(1..=12).contains(&month)
        || day < 1
        || day > days_in_month(year, month)
        || hour > 23
        || min > 59
        || sec > 59
        || ms > 999
    {
        return None;
    }
    let days = days_from_civil(year, month, day);
    let total_ms = days
        .checked_mul(86_400_000)?
        .checked_add((hour as i64) * 3_600_000)?
        .checked_add((min as i64) * 60_000)?
        .checked_add((sec as i64) * 1_000)?
        .checked_add(ms as i64)?;
    if total_ms.abs() > MAX_SAFE_INTEGER {
        return None;
    }
    Some(total_ms)
}

pub(crate) fn is_iso_utc_shape(text: &str) -> bool {
    let b = text.as_bytes();
    b.len() == 24
        && b[4] == b'-'
        && b[7] == b'-'
        && b[10] == b'T'
        && b[13] == b':'
        && b[16] == b':'
        && b[19] == b'.'
        && b[23] == b'Z'
        && b[0..4].iter().all(|c| c.is_ascii_digit())
        && b[5..7].iter().all(|c| c.is_ascii_digit())
        && b[8..10].iter().all(|c| c.is_ascii_digit())
        && b[11..13].iter().all(|c| c.is_ascii_digit())
        && b[14..16].iter().all(|c| c.is_ascii_digit())
        && b[17..19].iter().all(|c| c.is_ascii_digit())
        && b[20..23].iter().all(|c| c.is_ascii_digit())
}

/// Formats epoch ms as `YYYY-MM-DDTHH:MM:SS.sssZ`.
pub(crate) fn format_iso_utc(ms: i64) -> Option<String> {
    let days = ms.div_euclid(86_400_000);
    let rem = ms.rem_euclid(86_400_000) as u64;
    let (year, month, day) = civil_from_days(days);
    if !(0..=9999).contains(&year) {
        return None;
    }
    let hour = rem / 3_600_000;
    let min = (rem % 3_600_000) / 60_000;
    let sec = (rem % 60_000) / 1_000;
    let millis = rem % 1_000;
    Some(format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        year, month, day, hour, min, sec, millis
    ))
}

/// Splits a string matching `^(.*?)(\d+)([^0-9]*)$` into `(prefix, digits, suffix)`.
pub(crate) fn split_str_seq(s: &str) -> Option<(&str, &str, &str)> {
    let bytes = s.as_bytes();
    let mut suffix_start = bytes.len();
    while suffix_start > 0 && !bytes[suffix_start - 1].is_ascii_digit() {
        suffix_start -= 1;
    }
    let mut num_start = suffix_start;
    while num_start > 0 && bytes[num_start - 1].is_ascii_digit() {
        num_start -= 1;
    }
    if num_start == suffix_start {
        return None;
    }
    Some((
        &s[..num_start],
        &s[num_start..suffix_start],
        &s[suffix_start..],
    ))
}

pub(crate) fn decode_template_inner(raw: &str) -> Result<JsonString, Error> {
    if raw.starts_with('"') {
        return parse_json_string_literal(raw, false);
    }
    if !safe_id(raw) {
        return Err(Error::syntax("Invalid bare text."));
    }
    Ok(JsonString::from(raw))
}

pub(crate) fn apply_template(
    prefix: &str,
    mid: Option<&str>,
    suffix: &str,
    inner: &JsonString,
) -> Result<JsonString, Error> {
    if let Some(m) = mid {
        let bytes = inner.as_bytes();
        let bar = bytes
            .iter()
            .position(|&b| b == b'|')
            .ok_or_else(|| Error::syntax("Invalid two-slot template cell."))?;
        let mut out = Vec::with_capacity(prefix.len() + bytes.len() - 1 + m.len() + suffix.len());
        out.extend_from_slice(prefix.as_bytes());
        out.extend_from_slice(&bytes[..bar]);
        out.extend_from_slice(m.as_bytes());
        out.extend_from_slice(&bytes[bar + 1..]);
        out.extend_from_slice(suffix.as_bytes());
        Ok(JsonString::from_wtf8(out))
    } else if let Some(inner_str) = inner.as_str() {
        let mut out = String::with_capacity(prefix.len() + inner_str.len() + suffix.len());
        out.push_str(prefix);
        out.push_str(inner_str);
        out.push_str(suffix);
        Ok(JsonString::from_utf8(out))
    } else {
        let mut out = Vec::with_capacity(prefix.len() + inner.len() + suffix.len());
        out.extend_from_slice(prefix.as_bytes());
        out.extend_from_slice(inner.as_bytes());
        out.extend_from_slice(suffix.as_bytes());
        Ok(JsonString::from_wtf8(out))
    }
}

pub(crate) fn generate_sequence_value(
    mod_: &ColumnModifier,
    index: usize,
) -> Result<JsonValue, Error> {
    let idx = index as i64;
    match mod_ {
        ColumnModifier::SeqInt { start, step } => {
            let v = idx
                .checked_mul(*step)
                .and_then(|d| start.checked_add(d))
                .ok_or_else(|| Error::syntax("Sequence value out of safe integer range."))?;
            if v.abs() > MAX_SAFE_INTEGER {
                return Err(Error::syntax("Sequence value out of safe integer range."));
            }
            Ok(JsonValue::Number(v as f64))
        }
        ColumnModifier::SeqIso {
            start_ms, step_ms, ..
        } => {
            let ms = idx
                .checked_mul(*step_ms)
                .and_then(|d| start_ms.checked_add(d))
                .ok_or_else(|| Error::syntax("Invalid timestamp sequence."))?;
            let formatted =
                format_iso_utc(ms).ok_or_else(|| Error::syntax("Invalid timestamp sequence."))?;
            Ok(JsonValue::String(JsonString::from_utf8(formatted)))
        }
        ColumnModifier::SeqStr {
            prefix,
            start,
            pad,
            suffix,
            step,
            ..
        } => {
            let cur = idx
                .checked_mul(*step)
                .and_then(|d| start.checked_add(d))
                .ok_or_else(|| Error::syntax("Sequence value out of range."))?;
            if !(0..=MAX_SAFE_INTEGER).contains(&cur) {
                return Err(Error::syntax("Sequence value out of range."));
            }
            let num = format!("{:0width$}", cur, width = *pad);
            let mut out = String::with_capacity(prefix.len() + num.len() + suffix.len());
            out.push_str(prefix);
            out.push_str(&num);
            out.push_str(suffix);
            Ok(JsonValue::String(JsonString::from_utf8(out)))
        }
        _ => Err(Error::syntax("Not a sequence modifier.")),
    }
}

pub(crate) struct ParsedHeaderCell {
    pub path: Vec<JsonString>,
    pub nullable_parent_depth: Option<usize>,
    pub modifier: ColumnModifier,
}

fn parse_step_int(text: &str) -> Result<i64, Error> {
    if !is_int_str(text) {
        return Err(Error::syntax("Invalid sequence step."));
    }
    let step: i64 = text
        .parse()
        .map_err(|_| Error::syntax("Invalid sequence step."))?;
    if step == 0 || step.abs() > MAX_SAFE_INTEGER {
        return Err(Error::syntax("Invalid sequence step."));
    }
    Ok(step)
}

fn build_string_seq(
    start_val: &str,
    start_text: &str,
    step_part: Option<&str>,
) -> Result<ColumnModifier, Error> {
    let (prefix, num_str, suffix) =
        split_str_seq(start_val).ok_or_else(|| Error::syntax("Invalid string sequence start."))?;
    let start: i64 = num_str
        .parse()
        .map_err(|_| Error::syntax("Invalid string sequence start."))?;
    if start > MAX_SAFE_INTEGER {
        return Err(Error::syntax("Invalid string sequence start."));
    }
    let step = match step_part {
        None => 1,
        Some(s) => parse_step_int(s)?,
    };
    Ok(ColumnModifier::SeqStr {
        prefix: prefix.to_owned(),
        start,
        pad: num_str.len(),
        suffix: suffix.to_owned(),
        step,
        start_text: start_text.to_owned(),
    })
}

fn parse_iso_step(step: &str) -> Option<i64> {
    let bytes = step.as_bytes();
    if bytes.is_empty() || bytes[0] < b'1' || bytes[0] > b'9' {
        return None;
    }
    let mut split = 1;
    while split < bytes.len() && bytes[split].is_ascii_digit() {
        split += 1;
    }
    let amount: i64 = step[..split].parse().ok()?;
    let unit = &step[split..];
    let unit_ms = TIME_UNITS.iter().find(|&&(u, _)| u == unit)?.1;
    let step_ms = amount.checked_mul(unit_ms)?;
    if step_ms <= 0 || step_ms > MAX_SAFE_INTEGER {
        return None;
    }
    Some(step_ms)
}

fn parse_sequence_spec(spec: &str) -> Result<ColumnModifier, Error> {
    if spec.starts_with('"') {
        let end = quoted_end(spec, 0).ok_or_else(|| Error::syntax("Invalid sequence header."))?;
        let start_part = &spec[..end];
        let tail = &spec[end..];
        let step_part = if tail.is_empty() {
            None
        } else if let Some(rest) = tail.strip_prefix(',') {
            Some(rest)
        } else {
            return Err(Error::syntax("Invalid sequence header."));
        };
        let parsed = parse_json_string_literal(start_part, false)?;
        let parsed_str = parsed
            .as_str()
            .ok_or_else(|| Error::syntax("Invalid string sequence start."))?;
        return build_string_seq(parsed_str, start_part, step_part);
    }

    let (start_part, step_part) = match spec.rfind(',') {
        Some(comma) => (&spec[..comma], Some(&spec[comma + 1..])),
        None => (spec, None),
    };

    if is_int_str(start_part) {
        let start: i64 = start_part
            .parse()
            .map_err(|_| Error::syntax("Invalid sequence start."))?;
        if start.abs() > MAX_SAFE_INTEGER {
            return Err(Error::syntax("Invalid sequence start."));
        }
        let step = match step_part {
            None => 1,
            Some(s) => parse_step_int(s)?,
        };
        return Ok(ColumnModifier::SeqInt { start, step });
    }

    if is_iso_utc_shape(start_part) {
        if let Some(sp) = step_part {
            if let Some(step_ms) = parse_iso_step(sp) {
                let start_ms = parse_iso_utc(start_part)
                    .ok_or_else(|| Error::syntax("Invalid timestamp sequence."))?;
                return Ok(ColumnModifier::SeqIso {
                    start_ms,
                    step_ms,
                    start_text: start_part.to_owned(),
                    step_label: sp.to_owned(),
                });
            }
        }
    }

    if !safe_id(start_part) {
        return Err(Error::syntax("Invalid sequence header."));
    }
    build_string_seq(start_part, start_part, step_part)
}

pub(crate) fn parse_header_cell<F>(raw: &str, read_cell_val: F) -> Result<ParsedHeaderCell, Error>
where
    F: Fn(&str) -> Result<JsonValue, Error>,
{
    let base_end: usize;
    let mut path: Vec<JsonString>;
    let mut nullable_parent_depth: Option<usize> = None;

    if raw.starts_with('"') {
        base_end = quoted_end(raw, 0).ok_or_else(|| Error::syntax("Invalid header."))?;
        path = vec![read_key(&raw[..base_end])?];
    } else {
        base_end = raw.find(['=', '+', '~']).unwrap_or(raw.len());
        let base_str = &raw[..base_end];
        if base_str.is_empty() {
            return Err(Error::syntax("Invalid header."));
        }
        if base_str.contains("?.") {
            let parts: Vec<&str> = base_str.split('.').collect();
            path = Vec::with_capacity(parts.len());
            for (i, &part) in parts.iter().enumerate() {
                let seg = if let Some(stripped) = part.strip_suffix('?') {
                    if i == parts.len() - 1 || nullable_parent_depth.is_some() {
                        return Err(Error::syntax("Invalid header."));
                    }
                    nullable_parent_depth = Some(i);
                    stripped
                } else {
                    part
                };
                if !is_simple_segment(seg) {
                    return Err(Error::syntax("Invalid header."));
                }
                path.push(JsonString::from(seg));
            }
        } else {
            let parts: Vec<&str> = base_str.split('.').collect();
            path = Vec::with_capacity(parts.len());
            for &seg in &parts {
                if !is_simple_segment(seg) {
                    return Err(Error::syntax("Invalid header."));
                }
                path.push(JsonString::from(seg));
            }
        }
    }

    let rest = &raw[base_end..];
    if rest.is_empty() {
        return Ok(ParsedHeaderCell {
            path,
            nullable_parent_depth,
            modifier: ColumnModifier::None,
        });
    }

    if let Some(val_raw) = rest.strip_prefix("==") {
        if val_raw.is_empty() {
            return Err(Error::syntax("Invalid constant header."));
        }
        let value = read_cell_val(val_raw)?;
        return Ok(ParsedHeaderCell {
            path,
            nullable_parent_depth,
            modifier: ColumnModifier::Const {
                value,
                encoded: val_raw.to_owned(),
            },
        });
    }

    if let Some(spec) = rest.strip_prefix("+=") {
        if spec.is_empty() {
            return Err(Error::syntax("Invalid sequence header."));
        }
        let modifier = parse_sequence_spec(spec)?;
        return Ok(ParsedHeaderCell {
            path,
            nullable_parent_depth,
            modifier,
        });
    }

    if let Some(body) = rest.strip_prefix('~') {
        let star = body
            .find('*')
            .ok_or_else(|| Error::syntax("Invalid template header."))?;
        let prefix = &body[..star];
        let after_star = &body[star + 1..];
        let (mid, tail) = if let Some(star2) = after_star.find('*') {
            let m = &after_star[..star2];
            let t = &after_star[star2 + 1..];
            if m.chars().count() < 4 || m.contains('|') || find_template_forbidden(m).is_some() {
                return Err(Error::syntax("Invalid template header."));
            }
            if t.contains('*') {
                return Err(Error::syntax("Invalid template header."));
            }
            (Some(m.to_owned()), t)
        } else {
            (None, after_star)
        };
        let (suffix, default_raw) = match tail.find('=') {
            Some(eq) => (&tail[..eq], Some(&tail[eq + 1..])),
            None => (tail, None),
        };
        if find_template_forbidden(prefix).is_some() || find_template_forbidden(suffix).is_some() {
            return Err(Error::syntax("Invalid template header."));
        }
        let (default_inner, default_raw_owned) = match default_raw {
            Some("") => return Err(Error::syntax("Invalid template default.")),
            Some(dr) => (Some(decode_template_inner(dr)?), Some(dr.to_owned())),
            None => (None, None),
        };
        return Ok(ParsedHeaderCell {
            path,
            nullable_parent_depth,
            modifier: ColumnModifier::Template {
                prefix: prefix.to_owned(),
                mid,
                suffix: suffix.to_owned(),
                default_inner,
                default_raw: default_raw_owned,
            },
        });
    }

    if let Some(def_raw) = rest.strip_prefix('=') {
        if def_raw.is_empty() {
            return Err(Error::syntax("Invalid default header."));
        }
        let value = read_cell_val(def_raw)?;
        return Ok(ParsedHeaderCell {
            path,
            nullable_parent_depth,
            modifier: ColumnModifier::Default {
                value,
                encoded: def_raw.to_owned(),
            },
        });
    }

    Err(Error::syntax("Invalid header."))
}

pub(crate) fn has_header_modifier(raw: &str) -> bool {
    if raw.starts_with('"') {
        match quoted_end(raw, 0) {
            Some(end) => end < raw.len(),
            None => false,
        }
    } else {
        raw.contains('=') || raw.contains('+') || raw.contains('~') || raw.contains("?.")
    }
}

pub(crate) fn is_hoisted_heading(heading: &str) -> bool {
    if heading.starts_with('"') {
        if let Some(end) = quoted_end(heading, 0) {
            let rest = &heading[end..];
            return rest.starts_with("==") || rest.starts_with("+=");
        }
        return false;
    }
    if let Some(eq) = heading.find("==") {
        if eq > 0 && !heading[..eq].contains('~') && !heading[..eq].contains('=') {
            return true;
        }
    }
    if let Some(plus) = heading.find("+=") {
        if plus > 0 && !heading[..plus].contains('~') && !heading[..plus].contains('=') {
            return true;
        }
    }
    false
}

fn encode_template_inner(inner: &str, lone_check: Option<&dyn Fn(&str) -> bool>) -> String {
    if safe_id(inner) && !inner.starts_with('"') && !lone_check.is_some_and(|f| f(inner)) {
        inner.to_owned()
    } else {
        stringify_json_str(inner)
    }
}

fn trim_edge_start(s: &str) -> &str {
    s.trim_start_matches(is_edge_whitespace)
}

fn trim_edge_end(s: &str) -> &str {
    s.trim_end_matches(is_edge_whitespace)
}

fn safe_affix(text: &str, trim_leading: bool, trim_trailing: bool) -> String {
    let mut out = text;
    if trim_leading {
        out = trim_edge_start(out);
    }
    if trim_trailing {
        out = trim_edge_end(out);
    }
    if find_template_forbidden(out).is_some() {
        return String::new();
    }
    out.to_owned()
}

fn find_interior_constant(inners: &[&str]) -> Option<String> {
    if inners.len() < 3 {
        return None;
    }
    let mut base = inners[0];
    let mut base_utf16_len = base.encode_utf16().count();
    for &s in &inners[1..] {
        let len = s.encode_utf16().count();
        if len < base_utf16_len {
            base = s;
            base_utf16_len = len;
        }
    }
    if !(5..=128).contains(&base_utf16_len) {
        return None;
    }
    let second = if inners[0] == base {
        inners[1]
    } else {
        inners[0]
    };
    // Map char indices for base.
    let char_offsets: Vec<usize> = base.char_indices().map(|(i, _)| i).collect();
    let num_chars = char_offsets.len();
    if num_chars < 4 {
        return None;
    }
    let mut best_mid = "";
    let mut best_utf16_len = 0usize;

    for start_ci in 0..=num_chars - 4 {
        let start_b = char_offsets[start_ci];
        let mut end_ci = start_ci + 4;
        let end_b = if end_ci < num_chars {
            char_offsets[end_ci]
        } else {
            base.len()
        };
        let seed = &base[start_b..end_b];
        if seed.contains('|') || find_template_forbidden(seed).is_some() {
            continue;
        }
        if !second.contains(seed) {
            continue;
        }
        if !inners.iter().all(|s| s.contains(seed)) {
            continue;
        }
        while end_ci < num_chars {
            let next_b = if end_ci + 1 < num_chars {
                char_offsets[end_ci + 1]
            } else {
                base.len()
            };
            let cand = &base[start_b..next_b];
            if cand.contains('|') || find_template_forbidden(cand).is_some() {
                break;
            }
            if !inners.iter().all(|s| s.contains(cand)) {
                break;
            }
            end_ci += 1;
        }
        let final_b = if end_ci < num_chars {
            char_offsets[end_ci]
        } else {
            base.len()
        };
        let mid = &base[start_b..final_b];
        let mid_utf16 = mid.encode_utf16().count();
        if mid_utf16 > best_utf16_len {
            let valid_split = inners.iter().all(|s| {
                if let Some(idx) = s.find(mid) {
                    !s[..idx].contains('|')
                } else {
                    false
                }
            });
            if valid_split {
                best_mid = mid;
                best_utf16_len = mid_utf16;
            }
        }
    }
    if best_utf16_len >= 4 {
        Some(best_mid.to_owned())
    } else {
        None
    }
}

fn lcp_lcs(strings: &[&str]) -> (String, String) {
    if strings.len() < 2 {
        return (String::new(), String::new());
    }
    let first = strings[0];
    let mut prefix: &str = first;
    for &s in &strings[1..] {
        if prefix.is_empty() {
            break;
        }
        let mut byte_len = 0;
        for (a, b) in prefix.chars().zip(s.chars()) {
            if a != b {
                break;
            }
            byte_len += a.len_utf8();
        }
        prefix = &prefix[..byte_len];
    }
    if let Some(bad) = find_template_forbidden(prefix) {
        prefix = &prefix[..bad];
    }
    if !prefix.is_empty() && trim_edge_start(prefix).len() != prefix.len() {
        prefix = "";
    }

    let mut suffix: &str = first;
    for &s in &strings[1..] {
        if suffix.is_empty() {
            break;
        }
        let mut match_bytes = 0;
        for (a, b) in suffix.chars().rev().zip(s.chars().rev()) {
            if a != b {
                break;
            }
            match_bytes += a.len_utf8();
        }
        suffix = &suffix[suffix.len() - match_bytes..];
    }
    while let Some(bad) = find_template_forbidden(suffix) {
        let ch = suffix[bad..].chars().next().unwrap();
        suffix = &suffix[bad + ch.len_utf8()..];
    }
    if !suffix.is_empty() && trim_edge_end(suffix).len() != suffix.len() {
        suffix = "";
    }

    let min_len = strings.iter().map(|s| s.len()).min().unwrap_or(0);
    if prefix.len() + suffix.len() > min_len {
        let keep = min_len.saturating_sub(prefix.len());
        let mut start = suffix.len() - keep;
        while start < suffix.len() && !suffix.is_char_boundary(start) {
            start += 1;
        }
        suffix = &suffix[start..];
    }

    (
        safe_affix(prefix, true, false),
        safe_affix(suffix, false, true),
    )
}

fn detect_sequence(
    values: &BTreeMap<usize, &JsonValue>,
    row_count: usize,
) -> Option<ColumnModifier> {
    if row_count < 3 || values.len() != row_count {
        return None;
    }
    let v0 = *values.get(&0)?;
    let v1 = *values.get(&1)?;

    if let (JsonValue::Number(n0), JsonValue::Number(n1)) = (v0, v1) {
        if n0.fract() == 0.0
            && n1.fract() == 0.0
            && n0.abs() <= MAX_SAFE_INTEGER as f64
            && n1.abs() <= MAX_SAFE_INTEGER as f64
        {
            let i0 = *n0 as i64;
            let i1 = *n1 as i64;
            let step = i1.checked_sub(i0)?;
            if step == 0 || step.abs() > MAX_SAFE_INTEGER {
                return None;
            }
            for i in 2..row_count {
                let expected = (i as i64)
                    .checked_mul(step)
                    .and_then(|d| i0.checked_add(d))?;
                if expected.abs() > MAX_SAFE_INTEGER {
                    return None;
                }
                match values.get(&i) {
                    Some(JsonValue::Number(n)) if *n == expected as f64 => {}
                    _ => return None,
                }
            }
            return Some(ColumnModifier::SeqInt { start: i0, step });
        }
    }

    if let (JsonValue::String(s0_j), JsonValue::String(s1_j)) = (v0, v1) {
        let s0 = s0_j.as_str()?;
        let s1 = s1_j.as_str()?;

        if is_iso_utc_shape(s0) && is_iso_utc_shape(s1) {
            if let (Some(t0), Some(t1)) = (parse_iso_utc(s0), parse_iso_utc(s1)) {
                let step_ms = t1.checked_sub(t0)?;
                if step_ms > 0 && step_ms <= MAX_SAFE_INTEGER {
                    let mut ok = true;
                    for i in 0..row_count {
                        let expected_ms = match (i as i64)
                            .checked_mul(step_ms)
                            .and_then(|d| t0.checked_add(d))
                        {
                            Some(m) => m,
                            None => {
                                ok = false;
                                break;
                            }
                        };
                        let formatted = match format_iso_utc(expected_ms) {
                            Some(f) => f,
                            None => {
                                ok = false;
                                break;
                            }
                        };
                        match values.get(&i) {
                            Some(JsonValue::String(s))
                                if s.as_str() == Some(formatted.as_str()) => {}
                            _ => {
                                ok = false;
                                break;
                            }
                        }
                    }
                    if ok {
                        let mut step_label = format!("{}ms", step_ms);
                        for &(unit, unit_ms) in TIME_UNITS {
                            if step_ms % unit_ms == 0 {
                                step_label = format!("{}{}", step_ms / unit_ms, unit);
                                break;
                            }
                        }
                        return Some(ColumnModifier::SeqIso {
                            start_ms: t0,
                            step_ms,
                            start_text: s0.to_owned(),
                            step_label,
                        });
                    }
                }
            }
        }

        if let (Some((pre0, num0, suf0)), Some((pre1, num1, suf1))) =
            (split_str_seq(s0), split_str_seq(s1))
        {
            if pre0 == pre1 && suf0 == suf1 {
                if let (Ok(start), Ok(next)) = (num0.parse::<i64>(), num1.parse::<i64>()) {
                    if start <= MAX_SAFE_INTEGER && next <= MAX_SAFE_INTEGER {
                        let step = next - start;
                        let pad = num0.len();
                        if step != 0 && step.abs() <= MAX_SAFE_INTEGER {
                            let mut ok = true;
                            for i in 0..row_count {
                                let cur = match (i as i64)
                                    .checked_mul(step)
                                    .and_then(|d| start.checked_add(d))
                                {
                                    Some(c) if (0..=MAX_SAFE_INTEGER).contains(&c) => c,
                                    _ => {
                                        ok = false;
                                        break;
                                    }
                                };
                                let expected =
                                    format!("{}{:0width$}{}", pre0, cur, suf0, width = pad);
                                match values.get(&i) {
                                    Some(JsonValue::String(s))
                                        if s.as_str() == Some(expected.as_str()) => {}
                                    _ => {
                                        ok = false;
                                        break;
                                    }
                                }
                            }
                            if ok {
                                let needs_quote = !safe_id(s0)
                                    || s0.starts_with('"')
                                    || is_int_str(s0)
                                    || (step != 1 && s0.contains(','))
                                    || is_iso_utc_shape(s0);
                                let start_text = if needs_quote {
                                    stringify_json_str(s0)
                                } else {
                                    s0.to_owned()
                                };
                                return Some(ColumnModifier::SeqStr {
                                    prefix: pre0.to_owned(),
                                    start,
                                    pad,
                                    suffix: suf0.to_owned(),
                                    step,
                                    start_text,
                                });
                            }
                        }
                    }
                }
            }
        }
    }

    None
}

pub(crate) fn choose_column_modifier(
    values: &BTreeMap<usize, &JsonValue>,
    row_count: usize,
    write_cell: &dyn Fn(&JsonValue) -> String,
    is_raw_id: bool,
    allow_hoist: bool,
    lone_check: Option<&dyn Fn(&str) -> bool>,
) -> ColumnModifier {
    if row_count < 3 || values.len() < 2 {
        return ColumnModifier::None;
    }
    let all_present = values.len() == row_count;

    if allow_hoist && all_present {
        if let Some(&first) = values.get(&0) {
            let first_json = stringify_json(first);
            let mut all_same = true;
            for i in 1..row_count {
                if let Some(&cur) = values.get(&i) {
                    if cur != first && stringify_json(cur) != first_json {
                        all_same = false;
                        break;
                    }
                } else {
                    all_same = false;
                    break;
                }
            }
            if all_same {
                let encoded = write_cell(first);
                let header_add = 2 + encoded.len();
                let cell_bytes = if is_raw_id {
                    if let JsonValue::String(s) = first {
                        s.len()
                    } else {
                        encoded.len()
                    }
                } else {
                    encoded.len()
                };
                let saved = row_count * (cell_bytes + 1) - 1;
                if saved > header_add {
                    return ColumnModifier::Const {
                        value: first.clone(),
                        encoded,
                    };
                }
            }
        }
    }

    if allow_hoist && all_present {
        if let Some(seq) = detect_sequence(values, row_count) {
            let header_add = format_modifier(&seq).len();
            let mut raw_total = 0usize;
            for &v in values.values() {
                let b = if is_raw_id {
                    if let JsonValue::String(s) = v {
                        s.len()
                    } else {
                        write_cell(v).len()
                    }
                } else {
                    write_cell(v).len()
                };
                raw_total += b + 1;
            }
            if raw_total - 1 > header_add {
                return seq;
            }
        }
    }

    let mut base_cell_bytes = 0usize;
    let mut encoded_cache: Vec<String> = Vec::with_capacity(values.len());
    let mut present_values: Vec<&JsonValue> = Vec::with_capacity(values.len());
    let mut all_utf8_strings = true;
    let mut present_strings: Vec<&str> = Vec::new();

    for i in 0..row_count {
        let Some(&v) = values.get(&i) else {
            continue;
        };
        match v {
            JsonValue::String(s) => {
                if let Some(st) = s.as_str() {
                    present_strings.push(st);
                } else {
                    all_utf8_strings = false;
                }
            }
            _ => {
                all_utf8_strings = false;
            }
        }
        let cell = if is_raw_id {
            if let JsonValue::String(s) = v {
                s.as_str()
                    .map(str::to_owned)
                    .unwrap_or_else(|| write_cell(v))
            } else {
                write_cell(v)
            }
        } else {
            write_cell(v)
        };
        base_cell_bytes += cell.len();
        encoded_cache.push(cell);
        present_values.push(v);
    }

    let mut best = ColumnModifier::None;
    let mut best_delta: isize = 0;

    if all_present {
        // Insertion-ordered frequency map so ties break identically to JS/Python (first-seen wins).
        let mut freq_idx: HashMap<&str, usize> = HashMap::new();
        let mut freq_list: Vec<(&str, usize, &JsonValue)> = Vec::new();
        for (cell, &v) in encoded_cache.iter().zip(present_values.iter()) {
            if let Some(&idx) = freq_idx.get(cell.as_str()) {
                freq_list[idx].1 += 1;
            } else {
                let idx = freq_list.len();
                freq_idx.insert(cell.as_str(), idx);
                freq_list.push((cell.as_str(), 1, v));
            }
        }
        let mut top_cell = "";
        let mut top_count = 0usize;
        let mut top_value: Option<&JsonValue> = None;
        for &(cell, count, val) in &freq_list {
            if count > top_count {
                top_count = count;
                top_cell = cell;
                top_value = Some(val);
            }
        }
        if top_count >= 2 && !top_cell.is_empty() {
            let tv = top_value.unwrap();
            let def_encoded = write_cell(tv);
            let def_bytes = def_encoded.len();
            let mut new_cell_bytes = 0usize;
            for &v in &present_values {
                let c = write_cell(v);
                if c != def_encoded {
                    new_cell_bytes += c.len();
                }
            }
            let delta = (base_cell_bytes as isize) - ((new_cell_bytes + 1 + def_bytes) as isize);
            if delta > best_delta {
                best_delta = delta;
                best = ColumnModifier::Default {
                    value: tv.clone(),
                    encoded: def_encoded,
                };
            }
        }
    }

    if all_utf8_strings && present_strings.len() >= 2 {
        let (prefix, suffix) = lcp_lcs(&present_strings);
        let raw_inners: Vec<&str> = present_strings
            .iter()
            .map(|s| &s[prefix.len()..s.len() - suffix.len()])
            .collect();
        let inners: Vec<String> = raw_inners
            .iter()
            .map(|s| encode_template_inner(s, lone_check))
            .collect();
        let tmpl_cell_bytes: usize = inners.iter().map(|c| c.len()).sum();
        let tmpl_header_add = 2 + prefix.len() + suffix.len();
        let tmpl_delta =
            (base_cell_bytes as isize) - ((tmpl_cell_bytes + tmpl_header_add) as isize);
        if tmpl_delta > best_delta {
            best_delta = tmpl_delta;
            best = ColumnModifier::Template {
                prefix: prefix.clone(),
                mid: None,
                suffix: suffix.clone(),
                default_inner: None,
                default_raw: None,
            };
        }

        if all_present {
            let mut freq_idx: HashMap<&str, usize> = HashMap::new();
            let mut freq_list: Vec<(&str, usize)> = Vec::new();
            for cell in &inners {
                if let Some(&idx) = freq_idx.get(cell.as_str()) {
                    freq_list[idx].1 += 1;
                } else {
                    let idx = freq_list.len();
                    freq_idx.insert(cell.as_str(), idx);
                    freq_list.push((cell.as_str(), 1));
                }
            }
            let mut top_raw = "";
            let mut top_count = 0usize;
            for &(cell, count) in &freq_list {
                if count > top_count {
                    top_count = count;
                    top_raw = cell;
                }
            }
            if top_count >= 2
                && !top_raw.is_empty()
                && !top_raw.contains('\t')
                && !top_raw.contains('\n')
            {
                let top_bytes = top_raw.len();
                let combo_header_add = tmpl_header_add + 1 + top_bytes;
                let combo_cell_bytes = tmpl_cell_bytes - top_count * top_bytes;
                let combo_delta =
                    (base_cell_bytes as isize) - ((combo_cell_bytes + combo_header_add) as isize);
                if combo_delta > best_delta {
                    best_delta = combo_delta;
                    if let Ok(default_inner) = decode_template_inner(top_raw) {
                        best = ColumnModifier::Template {
                            prefix: prefix.clone(),
                            mid: None,
                            suffix: suffix.clone(),
                            default_inner: Some(default_inner),
                            default_raw: Some(top_raw.to_owned()),
                        };
                    }
                }
            }
        }

        if let Some(mid) = find_interior_constant(&raw_inners) {
            let two_cells: Vec<String> = raw_inners
                .iter()
                .map(|s| {
                    let idx = s.find(&mid).unwrap();
                    let combined = format!("{}|{}", &s[..idx], &s[idx + mid.len()..]);
                    encode_template_inner(&combined, lone_check)
                })
                .collect();
            let two_cell_bytes: usize = two_cells.iter().map(|c| c.len()).sum();
            let two_header_add = tmpl_header_add + 1 + mid.len();
            let two_delta =
                (base_cell_bytes as isize) - ((two_cell_bytes + two_header_add) as isize);
            if two_delta > best_delta {
                best = ColumnModifier::Template {
                    prefix,
                    mid: Some(mid),
                    suffix,
                    default_inner: None,
                    default_raw: None,
                };
            }
        }
    }

    best
}

pub(crate) fn format_modifier(mod_: &ColumnModifier) -> String {
    match mod_ {
        ColumnModifier::None => String::new(),
        ColumnModifier::Const { encoded, .. } => format!("=={}", encoded),
        ColumnModifier::SeqInt { start, step } => {
            if *step == 1 {
                format!("+={}", start)
            } else {
                format!("+={},{}", start, step)
            }
        }
        ColumnModifier::SeqStr {
            start_text, step, ..
        } => {
            if *step == 1 {
                format!("+={}", start_text)
            } else {
                format!("+={},{}", start_text, step)
            }
        }
        ColumnModifier::SeqIso {
            start_text,
            step_label,
            ..
        } => format!("+={},{}", start_text, step_label),
        ColumnModifier::Template {
            prefix,
            mid,
            suffix,
            default_raw,
            ..
        } => {
            let body = match mid {
                Some(m) => format!("~{}*{}*{}", prefix, m, suffix),
                None => format!("~{}*{}", prefix, suffix),
            };
            match default_raw {
                Some(dr) => format!("{}={}", body, dr),
                None => body,
            }
        }
        ColumnModifier::Default { encoded, .. } => format!("={}", encoded),
    }
}

pub(crate) fn encode_modified_cell(
    value: &JsonValue,
    mod_: &ColumnModifier,
    write_cell: &dyn Fn(&JsonValue) -> String,
    lone_check: Option<&dyn Fn(&str) -> bool>,
) -> String {
    match mod_ {
        ColumnModifier::Default { encoded, .. } => {
            let c = write_cell(value);
            if c == *encoded {
                String::new()
            } else {
                c
            }
        }
        ColumnModifier::Template {
            prefix,
            mid,
            suffix,
            default_raw,
            ..
        } => {
            let JsonValue::String(s_json) = value else {
                return write_cell(value);
            };
            let Some(s) = s_json.as_str() else {
                return write_cell(value);
            };
            let inner = &s[prefix.len()..s.len() - suffix.len()];
            let encoded = if let Some(m) = mid {
                let idx = inner.find(m.as_str()).unwrap();
                let combined = format!("{}|{}", &inner[..idx], &inner[idx + m.len()..]);
                encode_template_inner(&combined, lone_check)
            } else {
                encode_template_inner(inner, lone_check)
            };
            if default_raw.as_deref() == Some(encoded.as_str()) {
                String::new()
            } else {
                encoded
            }
        }
        _ => write_cell(value),
    }
}
