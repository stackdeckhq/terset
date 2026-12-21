use std::borrow::Cow;

use crate::cell_syntax::{encode_cell, read_cell};
use crate::child_table::has_child_heading;
use crate::codec::{encode_compact, match_root_count, read_document};
use crate::compact::{parse_header_cell, ColumnModifier, CompactProfile};
use crate::entry_syntax::{is_simple_segment, key_text, match_entry, quoted_end, NAMED_MARKER};
use crate::error::Error;
use crate::format17_dict::{dict_candidates, estimate_tokens};
use crate::format17_inline::inline_text;
use crate::json::{parse_json, stringify_json};
use crate::value::JsonValue;

fn framed(raw: &str) -> bool {
    raw.starts_with(['{', '['])
}

fn inline_from_json(raw: &str) -> Result<String, Error> {
    parse_json(raw).map(|value| inline_text(&value))
}

fn inline_raw(raw: &str) -> Cow<'_, str> {
    if framed(raw) {
        if let Ok(inline) = inline_from_json(raw) {
            return Cow::Owned(inline);
        }
    }
    Cow::Borrowed(raw)
}

fn named_cell(cell: &str) -> Cow<'_, str> {
    let end = if cell.starts_with('"') {
        quoted_end(cell, 0)
    } else {
        cell.find('=')
            .filter(|&end| is_simple_segment(&cell[..end]))
    };
    if let Some(end) = end.filter(|&end| cell.as_bytes().get(end) == Some(&b'=')) {
        let (name, raw) = cell.split_at(end + 1);
        if let Cow::Owned(inline) = inline_raw(raw) {
            return Cow::Owned(format!("{name}{inline}"));
        }
    }
    Cow::Borrowed(cell)
}

fn inline_table(
    lines: &[&str],
    start: usize,
    count: usize,
    keyed: bool,
    out: &mut Vec<String>,
) -> Result<usize, Error> {
    let header = lines[start];
    if has_child_heading(Some(header)) {
        let mut next = start + 1;
        for row in 0..=count {
            while lines.get(next).is_some_and(|line| line.starts_with(' ')) {
                next += 1;
            }
            if row < count {
                next += 1;
            }
        }
        out.extend(lines[start..next].iter().map(|line| (*line).to_owned()));
        return Ok(next);
    }
    let mut fields: Vec<_> = header.split('\t').skip(usize::from(keyed)).collect();
    if fields.last() == Some(&NAMED_MARKER) {
        fields.pop();
    }
    let mut active = Vec::new();
    for &field in &fields {
        let modifier = parse_header_cell(field, |raw| read_cell(raw, 0, None))?.modifier;
        if !modifier.is_hoisted() {
            active.push(modifier);
        }
    }
    let raw_ids = !keyed && fields.first() == Some(&"id");
    out.push(header.to_owned());
    let next = start + 1 + count;
    for row in &lines[start + 1..next] {
        let cells: Vec<_> = row
            .split('\t')
            .enumerate()
            .map(|(position, cell)| {
                let Some(column) = position.checked_sub(usize::from(keyed)) else {
                    return Cow::Borrowed(cell);
                };
                if raw_ids && column == 0 {
                    return Cow::Borrowed(cell);
                }
                match active.get(column) {
                    None => named_cell(cell),
                    Some(ColumnModifier::Template { .. } | ColumnModifier::Iso(_)) => {
                        Cow::Borrowed(cell)
                    }
                    Some(_) => inline_raw(cell),
                }
            })
            .collect();
        out.push(cells.join("\t"));
    }
    Ok(next)
}

fn inline_document(text: &str) -> Result<String, Error> {
    let lines: Vec<_> = text.split('\n').collect();
    let mut out = Vec::with_capacity(lines.len());
    if lines.len() > 1 {
        if let Some(count) = match_root_count(lines[0]) {
            let count = count
                .parse()
                .map_err(|_| Error::syntax("Invalid table count."))?;
            out.push(lines[0].to_owned());
            inline_table(&lines, 1, count, false, &mut out)?;
            return Ok(out.join("\n"));
        }
    }
    if text.starts_with('[') {
        return inline_from_json(text);
    }
    let mut index = 0;
    while let Some(&line) = lines.get(index) {
        index += 1;
        let Some(entry) = match_entry(line, true)? else {
            out.push(line.to_owned());
            continue;
        };
        if let Some(count) = entry.list_count.or(entry.keyed_count) {
            let count = count
                .parse()
                .map_err(|_| Error::syntax("Invalid table count."))?;
            out.push(line.to_owned());
            index = inline_table(&lines, index, count, entry.keyed_count.is_some(), &mut out)?;
        } else if let Some(raw) = entry.rest.strip_prefix(' ').filter(|raw| framed(raw)) {
            out.push(format!(
                "{}{}",
                &line[..line.len() - raw.len()],
                inline_from_json(raw)?
            ));
        } else {
            out.push(line.to_owned());
        }
    }
    Ok(out.join("\n"))
}

fn flat_document(value: &JsonValue) -> String {
    match value {
        JsonValue::Object(obj) if obj.is_empty() => "{}".to_owned(),
        JsonValue::Object(obj) => obj
            .ordered_entries()
            .into_iter()
            .map(|(key, value)| {
                let cell = if matches!(value, JsonValue::String(_)) {
                    encode_cell(value)
                } else {
                    inline_text(value)
                };
                format!("{}: {cell}", key_text(key))
            })
            .collect::<Vec<_>>()
            .join("\n"),
        _ => inline_text(value),
    }
}

/// Estimated payload plus rule tokens, and those rules. `None` if the text does not read back.
fn price(text: &str, json: &str) -> Option<(usize, String)> {
    let parsed = read_document(text).ok()?;
    if stringify_json(&parsed.value) != json {
        return None;
    }
    let rules = parsed.rules(parsed.needs_v17(text));
    Some((estimate_tokens(text) + estimate_tokens(&rules), rules))
}

pub(crate) fn encode17(value: &JsonValue) -> Result<String, Error> {
    encode17_with_rules(value).map(|(text, _)| text)
}

/// Format 1.7 text with its rules, kept from the pricing that chose it.
pub(crate) fn encode17_with_rules(value: &JsonValue) -> Result<(String, String), Error> {
    let json = stringify_json(value);
    let compact = encode_compact(value, CompactProfile::V17);
    let inline = inline_document(&compact).unwrap_or_else(|_| compact.clone());
    let flat = flat_document(value);

    let mut best = None;
    let mut best_cost = usize::MAX;
    let candidates = [&compact, &inline, &flat];
    for (index, &text) in candidates.iter().enumerate() {
        if candidates[..index].contains(&text) {
            continue;
        }
        if let Some((cost, rules)) = price(text, &json).filter(|(cost, _)| *cost < best_cost) {
            best = Some((text, rules));
            best_cost = cost;
        }
    }
    let (base, base_rules) =
        best.ok_or_else(|| Error::invalid_input("No Format 1.7 candidate."))?;
    let mut best = None;
    for text in dict_candidates(base) {
        if let Some((cost, rules)) = price(&text, &json).filter(|(cost, _)| *cost < best_cost) {
            best = Some((text, rules));
            best_cost = cost;
        }
    }
    Ok(best.unwrap_or_else(|| (base.clone(), base_rules)))
}
