use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};

use crate::entry_syntax::is_edge_whitespace;
use crate::error::Error;
use crate::format17_unicode::{is_letter, is_number};
use crate::json::{parse_json, stringify_json_str, write_json_str};
use crate::value::JsonValue;

pub(crate) const DICT_PREFIX: &str = "@dict ";
const INDEX: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
const MIN_TERM: usize = 5;
const MAX_TERM: usize = 256;
const MIN_USES: usize = 3;
const MARKER_TOKENS: isize = 2;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Piece {
    Word,
    Number,
    Symbol,
    Space,
}

fn piece(ch: char) -> Piece {
    if is_edge_whitespace(ch) {
        Piece::Space
    } else if is_letter(ch) {
        Piece::Word
    } else if is_number(ch) {
        Piece::Number
    } else {
        Piece::Symbol
    }
}

pub(crate) fn estimate_tokens(text: &str) -> usize {
    let mut chars = text.chars().peekable();
    let mut quarters = 0;
    while let Some(mut ch) = chars.next() {
        let mut kind = piece(ch);
        // The first three regex alternatives can absorb one leading ASCII space.
        if ch == ' ' && chars.peek().is_some_and(|&next| !is_edge_whitespace(next)) {
            ch = chars.next().unwrap();
            kind = piece(ch);
        }
        let mut length = ch.len_utf16();
        let mut count = 1;
        while (kind != Piece::Number || count < 3)
            && chars.peek().is_some_and(|&next| piece(next) == kind)
        {
            length += chars.next().unwrap().len_utf16();
            count += 1;
        }
        quarters += match kind {
            Piece::Word => 4 * length.div_ceil(7),
            Piece::Symbol => {
                if length <= 2 {
                    4
                } else {
                    length + 2
                }
            }
            Piece::Number | Piece::Space => 4,
        };
    }
    quarters.div_ceil(4)
}

fn component(ch: char) -> bool {
    ch == '_' || is_letter(ch) || is_number(ch)
}

fn component_end(cell: &str, start: usize) -> usize {
    cell[start..]
        .char_indices()
        .find(|&(_, ch)| !component(ch))
        .map_or(cell.len(), |(offset, _)| start + offset)
}

fn add_segments<'a>(cell: &'a str, found: &mut HashSet<&'a str>) {
    let mut index = 0;
    let mut parts = Vec::new();
    while let Some(ch) = cell[index..].chars().next() {
        if !component(ch) {
            index += ch.len_utf8();
            continue;
        }
        let start = index;
        parts.clear();
        loop {
            let end = component_end(cell, index);
            parts.push((index, end));
            index = end;
            if !matches!(
                cell.as_bytes().get(end),
                Some(b'-' | b'.' | b'/' | b':' | b'@')
            ) || !cell[end + 1..].chars().next().is_some_and(component)
            {
                break;
            }
            index += 1;
        }
        found.insert(&cell[start..index]);
        for (part, &(start, _)) in parts.iter().enumerate() {
            for &(_, end) in parts.iter().skip(part).take(4) {
                found.insert(&cell[start..end]);
            }
        }
    }
}

fn utf16_cmp(left: &str, right: &str) -> Ordering {
    left.encode_utf16().cmp(right.encode_utf16())
}

fn candidate_terms(text: &str) -> Vec<&str> {
    let mut frequencies = HashMap::new();
    let mut found = HashSet::new();
    for cell in text.split(['\n', '\t']) {
        found.insert(cell);
        add_segments(cell, &mut found);
        for term in found.drain() {
            if (MIN_TERM..=MAX_TERM).contains(&term.encode_utf16().count()) && !term.contains('^') {
                *frequencies.entry(term).or_insert(0usize) += 1;
            }
        }
    }
    let mut scored = Vec::new();
    for (term, uses) in frequencies {
        if uses < MIN_USES {
            continue;
        }
        let gain = uses as isize * (estimate_tokens(term) as isize - MARKER_TOKENS)
            - estimate_tokens(&stringify_json_str(term)) as isize
            - 1;
        if gain > 0 {
            scored.push((term, gain));
        }
    }
    scored.sort_unstable_by(|&(a, gain_a), &(b, gain_b)| {
        gain_b.cmp(&gain_a).then_with(|| utf16_cmp(a, b))
    });
    scored.into_iter().map(|(term, _)| term).collect()
}

fn substitute(text: &str, terms: &[&str]) -> String {
    let mut ordered = terms.to_vec();
    ordered.sort_unstable_by(|a, b| {
        b.encode_utf16()
            .count()
            .cmp(&a.encode_utf16().count())
            .then_with(|| utf16_cmp(a, b))
    });
    let mut used = HashMap::new();
    let mut dictionary = String::from(DICT_PREFIX);
    dictionary.push('[');
    let mut body = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(ch) = rest.chars().next() {
        if let Some(&term) = ordered.iter().find(|&&term| rest.starts_with(term)) {
            let next_index = used.len();
            let index = *used.entry(term).or_insert_with(|| {
                if next_index > 0 {
                    dictionary.push(',');
                }
                write_json_str(term, &mut dictionary);
                next_index
            });
            body.push('^');
            body.push(char::from(INDEX[index]));
            rest = &rest[term.len()..];
        } else {
            body.push(ch);
            if ch == '^' {
                body.push('^');
            }
            rest = &rest[ch.len_utf8()..];
        }
    }
    dictionary.push_str("]\n");
    dictionary.push_str(&body);
    dictionary
}

pub(crate) fn dict_candidates(text: &str) -> impl Iterator<Item = String> + '_ {
    let terms = candidate_terms(text);
    let mut sizes = [1, 4, 8, 16, INDEX.len()]
        .map(|size| size.min(terms.len()))
        .into_iter()
        .filter(|&size| size > 0)
        .peekable();
    std::iter::from_fn(move || {
        let size = sizes.next()?;
        while sizes.next_if_eq(&size).is_some() {}
        Some(substitute(text, &terms[..size]))
    })
}

pub(crate) fn expand_dict(text: &str) -> Result<String, Error> {
    let (header, mut body) = text[DICT_PREFIX.len()..]
        .split_once('\n')
        .ok_or_else(|| Error::syntax("Missing dictionary body."))?;
    let JsonValue::Array(entries) = parse_json(header)? else {
        return Err(Error::syntax("Invalid dictionary."));
    };
    if entries.is_empty() || entries.len() > INDEX.len() {
        return Err(Error::syntax("Invalid dictionary."));
    }
    let mut terms = Vec::with_capacity(entries.len());
    for entry in &entries {
        let JsonValue::String(term) = entry else {
            return Err(Error::syntax("Invalid dictionary entry."));
        };
        // A WTF-8 three-byte surrogate counts as one UTF-16 code unit.
        let bytes = term.as_bytes();
        let length = bytes
            .iter()
            .map(|&byte| match byte {
                0x80..=0xbf => 0,
                0xf0..=0xff => 2,
                _ => 1,
            })
            .sum::<usize>();
        if !(MIN_TERM..=MAX_TERM).contains(&length)
            || bytes
                .iter()
                .any(|byte| matches!(byte, b'^' | b'\t' | b'\n'))
        {
            return Err(Error::syntax("Invalid dictionary entry."));
        }
        terms.push(term);
    }

    let mut expanded = String::with_capacity(body.len());
    while let Some((plain, marker)) = body.split_once('^') {
        expanded.push_str(plain);
        if marker.starts_with('^') {
            expanded.push('^');
        } else {
            let term = marker
                .bytes()
                .next()
                .and_then(|digit| INDEX.iter().position(|&index| index == digit))
                .and_then(|index| terms.get(index))
                .ok_or_else(|| Error::syntax("Invalid dictionary reference."))?;
            // Canonical documents represent lone surrogates with JSON escapes.
            expanded.push_str(
                term.as_str()
                    .ok_or_else(|| Error::syntax("Noncanonical Terset text."))?,
            );
        }
        body = &marker[1..];
    }
    expanded.push_str(body);
    Ok(expanded)
}

#[cfg(test)]
mod tests {
    use super::estimate_tokens;

    #[test]
    fn matches_the_typescript_unicode_token_estimator() {
        // Expected totals from format17-dict.ts under Node 24.
        for (text, expected) in [
            ("hello world", 2),
            ("from  there\t3.14!?", 8),
            ("a\u{0085}b\u{feff}c\u{0085}d", 7),
            ("🐬🐬! !\r\nx", 5),
            ("𐐀𐐀𐐀𐐀", 2),
            ("𝟎𝟏𝟐𝟑Ⅻ௧", 2),
            ("α\u{0345}βa\u{0301}_δ", 5),
            ("Ⅿ１௰ abc", 2),
            ("連絡先：名前（オプション）", 6),
        ] {
            assert_eq!(estimate_tokens(text), expected, "{text:?}");
        }
    }
}
