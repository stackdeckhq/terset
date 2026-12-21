use std::collections::{HashMap, HashSet};
use std::str::FromStr;

use crate::cell_syntax::{
    encode_cell, note_cell, read_cell, read_named_fields, validate_value, RuleFeatures,
};
use crate::child_table::{child_table_candidate, has_child_heading, read_child_table};
use crate::compact::{
    apply_template, decode_template_inner, generate_sequence_value, parse_header_cell,
    ColumnModifier, CompactProfile,
};
use crate::entry_syntax::{
    is_bare_json, is_entry_lookalike, key_text, match_entry, read_key, safe_id, safe_id_json,
    set_entry_path, set_path, set_unique, MAX_ENTRY_SEGMENTS, MAX_HEADER_SEGMENTS, MAX_JSON_DEPTH,
    NAMED_MARKER,
};
use crate::error::{Error, ErrorKind};
use crate::format17_dict::{expand_dict, DICT_PREFIX};
use crate::format17_encode::{encode17, encode17_with_rules};
use crate::format17_rules::rules17;
use crate::json::{stringify_json, stringify_json_string};
use crate::table_encode::{encode_table, Compact16Stats, LegacyFormat};
use crate::value::{JsonObject, JsonString, JsonValue};

const MIN_PATH_SAVINGS_BYTES: usize = 256;
const MIN_CHILD_SAVINGS_BYTES: usize = 256;
const MIN_COMPACT_SAVINGS_BYTES: usize = 32;
const MAX_SAFE_INTEGER: u64 = 9_007_199_254_740_991;

/// Terset format version to write. The decoder accepts all eight versions (`1.0` through `1.7`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum FormatVersion {
    /// Format 1.0: tab-separated tables with empty cells.
    V1_0,
    /// Format 1.1: named cells (`name=value`) for sparse fields.
    V1_1,
    /// Format 1.2: path entries (`a/b: value`) with 256-byte margin.
    V1_2,
    /// Format 1.3: sparse positional columns and nested columns across absent objects.
    V1_3,
    /// Format 1.4: named break rows and labeled columns.
    V1_4,
    /// Format 1.5: shared child tables (`field[]`) with 256-byte margin.
    V1_5,
    /// Format 1.6: column constants, sequences, templates, defaults, nullable/sparse nesting, trailing trim.
    V1_6,
    /// Format 1.7 (default): inline framing, ISO packing, dictionaries, and majority defaults.
    #[default]
    V1_7,
}

impl FormatVersion {
    /// Returns the canonical version string (`"1.0"` through `"1.7"`).
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::V1_0 => "1.0",
            Self::V1_1 => "1.1",
            Self::V1_2 => "1.2",
            Self::V1_3 => "1.3",
            Self::V1_4 => "1.4",
            Self::V1_5 => "1.5",
            Self::V1_6 => "1.6",
            Self::V1_7 => "1.7",
        }
    }
}

impl FromStr for FormatVersion {
    type Err = Error;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "1.0" => Ok(Self::V1_0),
            "1.1" => Ok(Self::V1_1),
            "1.2" => Ok(Self::V1_2),
            "1.3" => Ok(Self::V1_3),
            "1.4" => Ok(Self::V1_4),
            "1.5" => Ok(Self::V1_5),
            "1.6" => Ok(Self::V1_6),
            "1.7" => Ok(Self::V1_7),
            _ => Err(Error::new(
                ErrorKind::InvalidFormat,
                r#"format must be "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6" or "1.7"."#,
            )),
        }
    }
}

/// Select an encoding by intent. Pin a format for exact wire compatibility.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum EncodeProfile {
    /// Favor compact text.
    #[default]
    Compact,
    /// Favor plain tables without compact column modifiers.
    Readable,
}

impl EncodeProfile {
    /// The public profile name.
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Compact => "compact",
            Self::Readable => "readable",
        }
    }

    /// The wire format selected by this release.
    pub const fn format(self) -> FormatVersion {
        match self {
            Self::Compact => FormatVersion::V1_7,
            Self::Readable => FormatVersion::V1_5,
        }
    }
}

impl FromStr for EncodeProfile {
    type Err = Error;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "compact" => Ok(Self::Compact),
            "readable" => Ok(Self::Readable),
            _ => Err(Error::new(
                ErrorKind::InvalidFormat,
                r#"profile must be "compact" or "readable"."#,
            )),
        }
    }
}

/// Options for [`encode_with`].
#[derive(Debug, Clone, Copy, Default)]
pub struct EncodeOptions {
    /// Target format version. Defaults to [`FormatVersion::V1_7`].
    pub format: FormatVersion,
}

impl EncodeOptions {
    /// Selects the format for a profile.
    pub const fn with_profile(profile: EncodeProfile) -> Self {
        Self {
            format: profile.format(),
        }
    }

    /// Creates options targeting a specific [`FormatVersion`].
    pub const fn with_format(format: FormatVersion) -> Self {
        Self { format }
    }
}

/// Encodes a JSON object or array as Terset text using the default format (`1.7`).
pub fn encode(value: &JsonValue) -> Result<String, Error> {
    encode_with(value, EncodeOptions::default())
}

/// Encodes a JSON object or array as Terset text with explicit [`EncodeOptions`].
pub fn encode_with(value: &JsonValue, options: EncodeOptions) -> Result<String, Error> {
    validate_value(value, 0, false)?;
    if !matches!(value, JsonValue::Object(_) | JsonValue::Array(_)) {
        return Err(Error::invalid_input(
            "Terset requires a root object or array.",
        ));
    }
    if options.format == FormatVersion::V1_7 {
        encode17(value)
    } else {
        Ok(encode_legacy_version(value, options.format))
    }
}

/// The text [`encode_with`] writes and the rules [`rules_for`] returns for it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EncodedWithRules {
    /// Same as `encode_with(value, options)`.
    pub text: String,
    /// Same as `rules_for(&text)`.
    pub rules: String,
}

/// Encodes once and returns the text with its fitted rules.
///
/// Equal to `encode_with` followed by [`rules_for`] on its output, without
/// decoding the text again or re-encoding it for the canonical check.
pub fn encode_with_rules(
    value: &JsonValue,
    options: EncodeOptions,
) -> Result<EncodedWithRules, Error> {
    validate_value(value, 0, false)?;
    if !matches!(value, JsonValue::Object(_) | JsonValue::Array(_)) {
        return Err(Error::invalid_input(
            "Terset requires a root object or array.",
        ));
    }
    // Format 1.7 prices every candidate with its rules, so the winner's are kept.
    if options.format == FormatVersion::V1_7 {
        let (text, rules) = encode17_with_rules(value)?;
        return Ok(EncodedWithRules { text, rules });
    }
    // Older formats only need the features their own output uses.
    let text = encode_legacy_version(value, options.format);
    let rules = read_document(&text)?.rules(false);
    Ok(EncodedWithRules { text, rules })
}

/// Strictly decodes canonical Terset text (formats `1.0` through `1.7`) into a [`JsonValue`].
pub fn decode(text: &str) -> Result<JsonValue, Error> {
    Ok(read_canonical(text)?.0.value)
}

/// Returns the fitted prompt rules needed by canonical Terset text.
/// Rejects the same noncanonical or invalid texts as [`decode`].
pub fn rules_for(text: &str) -> Result<String, Error> {
    let (parsed, v17) = read_canonical(text)?;
    Ok(parsed.rules(v17))
}

fn list_table(
    value: &JsonValue,
    format: LegacyFormat,
    json_bytes: Option<usize>,
    write_cell: &dyn Fn(&JsonValue) -> String,
    compact16: bool,
    stats: Option<&mut Compact16Stats>,
) -> Option<(usize, String)> {
    let JsonValue::Array(arr) = value else {
        return None;
    };
    let mut rows = Vec::with_capacity(arr.len());
    for item in arr {
        match item {
            JsonValue::Object(obj) => rows.push(obj),
            _ => return None,
        }
    }
    let bytes = json_bytes.unwrap_or_else(|| stringify_json(value).len());
    let body = encode_table(&rows, format, &[], bytes, write_cell, compact16, stats)?;
    if body.bytes < bytes {
        Some((body.bytes, body.parts))
    } else {
        None
    }
}

struct MeasuredText {
    bytes: usize,
    text: String,
}

impl MeasuredText {
    fn new(text: String) -> Self {
        let bytes = text.len();
        Self { bytes, text }
    }
}

fn entry_form(
    name: &str,
    value: &JsonValue,
    json_text: &str,
    format: LegacyFormat,
    write_cell: &dyn Fn(&JsonValue) -> String,
    compact16: bool,
    mut stats: Option<&mut Compact16Stats>,
) -> MeasuredText {
    if let JsonValue::Array(arr) = value {
        if let Some((body_bytes, body_parts)) = list_table(
            value,
            format,
            Some(json_text.len()),
            write_cell,
            compact16,
            stats.as_deref_mut(),
        ) {
            let prefix = format!("{}[{}]:\n", name, arr.len());
            let bytes = prefix.len() + body_bytes;
            return MeasuredText {
                bytes,
                text: format!("{}{}", prefix, body_parts),
            };
        }
    }

    let val_str = match value {
        JsonValue::String(s) if is_bare_json(s) => s.as_str().unwrap(),
        _ => json_text,
    };
    let fallback = MeasuredText::new(format!("{}: {}", name, val_str));

    let JsonValue::Object(obj) = value else {
        return fallback;
    };
    let ordered = obj.ordered_entries();
    if ordered.len() < 2 {
        return fallback;
    }
    let mut keys: Vec<&JsonString> = Vec::with_capacity(ordered.len());
    let mut rows: Vec<&JsonObject> = Vec::with_capacity(ordered.len());
    for (k, v) in ordered {
        if !safe_id_json(k) || k.as_str().map_or(true, is_entry_lookalike) {
            return fallback;
        }
        let JsonValue::Object(row_obj) = v else {
            return fallback;
        };
        keys.push(k);
        rows.push(row_obj);
    }
    let Some(body) = encode_table(
        &rows,
        format,
        &keys,
        fallback.bytes,
        write_cell,
        compact16,
        stats,
    ) else {
        return fallback;
    };
    let prefix = format!("{}{{{}}}:\n", name, keys.len());
    let keyed_bytes = prefix.len() + body.bytes;
    if keyed_bytes < fallback.bytes {
        MeasuredText {
            bytes: keyed_bytes,
            text: format!("{}{}", prefix, body.parts),
        }
    } else {
        fallback
    }
}

struct EntryPlan {
    json: String,
    base: MeasuredText,
    entry: MeasuredText,
}

#[allow(clippy::too_many_arguments)]
fn plan_entry(
    name: &str,
    value: &JsonValue,
    remaining: usize,
    format: LegacyFormat,
    write_cell: &dyn Fn(&JsonValue) -> String,
    compact16: bool,
    mut stats: Option<&mut Compact16Stats>,
) -> EntryPlan {
    let members = if remaining > 0 {
        if let JsonValue::Object(obj) = value {
            obj.ordered_entries()
        } else {
            Vec::new()
        }
    } else {
        Vec::new()
    };

    let (json, path) = if !members.is_empty() {
        let mut fields: Vec<String> = Vec::with_capacity(members.len());
        let mut entries_bytes = 0usize;
        let mut entries_text: Vec<String> = Vec::with_capacity(members.len());
        for (key, child) in members {
            let quoted = stringify_json_string(key);
            let seg = key_text(key);
            let child_name = format!("{}/{}", name, seg);
            let plan = plan_entry(
                &child_name,
                child,
                remaining - 1,
                format,
                write_cell,
                compact16,
                stats.as_deref_mut(),
            );
            fields.push(format!("{}:{}", quoted, plan.json));
            if !entries_text.is_empty() {
                entries_bytes += 1; // '\n'
            }
            entries_bytes += plan.entry.bytes;
            entries_text.push(plan.entry.text);
        }
        let json_str = format!("{{{}}}", fields.join(","));
        let path_mt = MeasuredText {
            bytes: entries_bytes,
            text: entries_text.join("\n"),
        };
        (json_str, Some(path_mt))
    } else {
        (stringify_json(value), None)
    };

    let base = entry_form(name, value, &json, format, write_cell, compact16, stats);
    let entry = match path {
        Some(p) if p.bytes < base.bytes => p,
        _ => MeasuredText {
            bytes: base.bytes,
            text: base.text.clone(),
        },
    };

    EntryPlan { json, base, entry }
}

fn encode_legacy(
    value: &JsonValue,
    format: LegacyFormat,
    compact16: bool,
    mut stats: Option<&mut Compact16Stats>,
) -> String {
    if let JsonValue::Array(arr) = value {
        return match list_table(value, format, None, &encode_cell, compact16, stats) {
            Some((_, parts)) => format!("[{}]\n{}", arr.len(), parts),
            None => stringify_json(value),
        };
    }

    let JsonValue::Object(obj) = value else {
        unreachable!("validated root must be object or array")
    };
    if obj.is_empty() {
        return "{}".to_owned();
    }

    let ordered = obj.ordered_entries();
    if matches!(format, LegacyFormat::V1_0 | LegacyFormat::V1_1) {
        return ordered
            .into_iter()
            .map(|(key, entry)| {
                let name = key_text(key);
                let json = stringify_json(entry);
                entry_form(&name, entry, &json, format, &encode_cell, false, None).text
            })
            .collect::<Vec<_>>()
            .join("\n");
    }

    let plans: Vec<EntryPlan> = ordered
        .into_iter()
        .map(|(key, entry)| {
            let name = key_text(key);
            plan_entry(
                &name,
                entry,
                MAX_ENTRY_SEGMENTS - 1,
                format,
                &encode_cell,
                compact16,
                stats.as_deref_mut(),
            )
        })
        .collect();

    let savings: isize = plans
        .iter()
        .map(|p| (p.base.bytes as isize) - (p.entry.bytes as isize))
        .sum();
    let use_paths = savings >= MIN_PATH_SAVINGS_BYTES as isize;
    plans
        .into_iter()
        .map(|p| if use_paths { p.entry.text } else { p.base.text })
        .collect::<Vec<_>>()
        .join("\n")
}

fn encode_legacy_version(value: &JsonValue, format: FormatVersion) -> String {
    match format {
        FormatVersion::V1_0 => encode_legacy(value, LegacyFormat::V1_0, false, None),
        FormatVersion::V1_1 => encode_legacy(value, LegacyFormat::V1_1, false, None),
        FormatVersion::V1_2 => encode_legacy(value, LegacyFormat::V1_2, false, None),
        FormatVersion::V1_3 => encode_legacy(value, LegacyFormat::V1_3, false, None),
        FormatVersion::V1_4 => encode_legacy(value, LegacyFormat::V1_4, false, None),
        FormatVersion::V1_5 => encode_child15(value),
        FormatVersion::V1_6 => encode_compact(value, CompactProfile::Rust16),
        FormatVersion::V1_7 => unreachable!("Format 1.7 uses candidate pricing"),
    }
}

fn encode_child15(value: &JsonValue) -> String {
    let base = encode_legacy(value, LegacyFormat::V1_4, false, None);
    let child = child_table_candidate(value, &base, &encode_cell, false, CompactProfile::Rust16);
    if base.len().saturating_sub(child.len()) >= MIN_CHILD_SAVINGS_BYTES {
        child
    } else {
        base
    }
}

pub(crate) fn encode_compact(value: &JsonValue, profile: CompactProfile) -> String {
    let mut stats = Compact16Stats {
        profile,
        ..Compact16Stats::default()
    };
    let base = encode_legacy(value, LegacyFormat::V1_4, true, Some(&mut stats));
    let child = child_table_candidate(value, &base, &encode_cell, true, profile);
    let used_child = base.len().saturating_sub(child.len()) >= MIN_CHILD_SAVINGS_BYTES;
    let compact = if used_child { child } else { base };
    if !used_child && (!stats.used16 || stats.saved_bytes >= MIN_COMPACT_SAVINGS_BYTES * 2) {
        return compact;
    }
    let legacy = encode_child15(value);
    if legacy.len().saturating_sub(compact.len()) >= MIN_COMPACT_SAVINGS_BYTES {
        compact
    } else {
        legacy
    }
}

// --- Decoding ---

#[derive(Default)]
struct DocExtensions {
    paths: bool,
    children: bool,
    compact16: bool,
}

enum HeaderTrieNode {
    Leaf,
    Branch(HashMap<JsonString, HeaderTrieNode>),
}

fn read_table(
    lines: &[&str],
    start: usize,
    count: usize,
    keyed: bool,
    row_depth: usize,
    mut features: Option<&mut RuleFeatures>,
    extensions: &mut DocExtensions,
) -> Result<JsonValue, Error> {
    let raw_header = *lines
        .get(start)
        .ok_or_else(|| Error::syntax("Missing table header."))?;
    let mut fields: Vec<&str> = raw_header.split('\t').collect();
    if keyed {
        if fields.first().copied() != Some("@key") {
            return Err(Error::syntax("Missing @key marker."));
        }
        fields.remove(0);
    }
    let named = fields.last().copied() == Some(NAMED_MARKER);
    if named {
        fields.pop();
    }
    if fields.is_empty() && !named {
        return Err(Error::syntax("Missing table fields."));
    }

    let mut parsed_headers = Vec::with_capacity(fields.len());
    for &field in &fields {
        let parsed = parse_header_cell(field, |raw| read_cell(raw, row_depth + 1, None))?;
        if parsed.path.len() > MAX_HEADER_SEGMENTS {
            return Err(Error::syntax("Maximum header path is 8 segments."));
        }
        if row_depth + parsed.path.len() > MAX_JSON_DEPTH {
            return Err(Error::depth_limit());
        }
        parsed_headers.push(parsed);
    }

    let mut has_mod = false;
    for p in &parsed_headers {
        if p.nullable_parent_depth.is_some() {
            has_mod = true;
            if let Some(f) = features.as_deref_mut() {
                f.add(RuleFeatures::NULLABLE_NESTED);
            }
        }
        match &p.modifier {
            ColumnModifier::None => {}
            ColumnModifier::Const { .. } => {
                has_mod = true;
                if let Some(f) = features.as_deref_mut() {
                    f.add(RuleFeatures::CONST_COL);
                }
            }
            ColumnModifier::SeqInt { .. }
            | ColumnModifier::SeqStr { .. }
            | ColumnModifier::SeqIso { .. } => {
                has_mod = true;
                if let Some(f) = features.as_deref_mut() {
                    f.add(RuleFeatures::SEQ_COL);
                }
            }
            ColumnModifier::Template {
                default_raw, mid, ..
            } => {
                has_mod = true;
                if let Some(f) = features.as_deref_mut() {
                    f.add(RuleFeatures::TEMPLATE_COL);
                    f.add(if mid.is_some() {
                        RuleFeatures::TEMPLATE_MID
                    } else {
                        RuleFeatures::TEMPLATE_ONE
                    });
                    if default_raw.is_some() {
                        f.add(RuleFeatures::DEFAULT_COL);
                    }
                }
            }
            ColumnModifier::Default { .. } => {
                has_mod = true;
                if let Some(f) = features.as_deref_mut() {
                    f.add(RuleFeatures::DEFAULT_COL);
                }
            }
            ColumnModifier::Iso(_) => {
                has_mod = true;
                if let Some(f) = features.as_deref_mut() {
                    f.add(RuleFeatures::ISO);
                }
            }
        }
    }
    if has_mod {
        extensions.compact16 = true;
    }
    if let Some(f) = features.as_deref_mut() {
        f.add(RuleFeatures::TABLE);
        if named {
            f.add(RuleFeatures::NAMED);
        }
        if keyed {
            f.add(RuleFeatures::KEYED);
        }
        if parsed_headers.iter().any(|p| p.path.len() > 1) {
            f.add(RuleFeatures::NESTED);
        }
    }

    // Check header trie for duplicate or conflicting paths.
    let mut trie: HashMap<JsonString, HeaderTrieNode> = HashMap::new();
    for parsed in &parsed_headers {
        let mut node = &mut trie;
        for (pos, seg) in parsed.path.iter().enumerate() {
            let is_last = pos == parsed.path.len() - 1;
            if is_last {
                if node.contains_key(seg) {
                    return Err(Error::syntax("Duplicate or conflicting header."));
                }
                node.insert(seg.clone(), HeaderTrieNode::Leaf);
            } else {
                let entry = node
                    .entry(seg.clone())
                    .or_insert_with(|| HeaderTrieNode::Branch(HashMap::new()));
                match entry {
                    HeaderTrieNode::Leaf => {
                        return Err(Error::syntax("Duplicate or conflicting header."));
                    }
                    HeaderTrieNode::Branch(map) => {
                        node = map;
                    }
                }
            }
        }
    }

    let ids = !keyed && fields.first().copied() == Some("id");
    if ids {
        if let Some(f) = features.as_deref_mut() {
            f.add(RuleFeatures::ID);
        }
    }
    if start + 1 + count > lines.len() {
        return Err(Error::syntax("Row count mismatch."));
    }

    let active_count = parsed_headers
        .iter()
        .filter(|p| !p.modifier.is_hoisted())
        .count();

    let mut breaks: HashMap<usize, JsonObject> = HashMap::new();
    if named && !keyed && !has_mod && fields.len() > 1 {
        for index in 0..count {
            let line = lines[start + 1 + index];
            let cells: Vec<&str> = line.splitn(fields.len(), '\t').collect();
            if cells.len() == fields.len() {
                continue;
            }
            let mut row = JsonObject::new();
            read_named_fields(&cells, 0, &mut row, row_depth, features.as_deref_mut())?;
            breaks.insert(index, row);
        }
    }

    let prefixes: Vec<String> = if !breaks.is_empty() {
        if let Some(f) = features.as_deref_mut() {
            f.add(RuleFeatures::EMPTY);
            f.add(RuleFeatures::BREAK_ROW);
        }
        fields.iter().map(|f| format!("{}=", f)).collect()
    } else {
        Vec::new()
    };

    let mut result_arr: Vec<JsonValue> = if keyed {
        Vec::new()
    } else {
        Vec::with_capacity(count)
    };
    let mut result_obj: JsonObject = if keyed {
        JsonObject::with_capacity(count)
    } else {
        JsonObject::new()
    };

    let expected = active_count + usize::from(keyed);
    let allow_trim = has_mod && !named;

    for index in 0..count {
        if let Some(break_row) = breaks.remove(&index) {
            result_arr.push(JsonValue::Object(break_row));
            continue;
        }
        let line = lines[start + 1 + index];
        let mut cells: Vec<&str> = if ((named && active_count == 0 && !keyed)
            || (allow_trim && active_count == 0 && !keyed)
            || (allow_trim && line.is_empty()))
            && line.is_empty()
        {
            Vec::new()
        } else {
            line.split('\t').collect()
        };

        if allow_trim {
            if cells.len() > expected {
                return Err(Error::syntax("Wrong cell count."));
            }
            while cells.len() < expected {
                cells.push("");
            }
        } else if if named {
            cells.len() < expected
        } else {
            cells.len() != expected
        } {
            return Err(Error::syntax("Wrong cell count."));
        }

        let entry_key = if keyed { Some(cells.remove(0)) } else { None };

        let mut row = JsonObject::with_capacity(parsed_headers.len());
        let mut active_idx = 0usize;

        for (column, parsed) in parsed_headers.iter().enumerate() {
            match &parsed.modifier {
                ColumnModifier::Const { value, .. } => {
                    set_path(&mut row, &parsed.path, value.clone())?;
                    continue;
                }
                ColumnModifier::SeqInt { .. }
                | ColumnModifier::SeqStr { .. }
                | ColumnModifier::SeqIso { .. } => {
                    let val = generate_sequence_value(&parsed.modifier, index)?;
                    set_path(&mut row, &parsed.path, val)?;
                    continue;
                }
                _ => {}
            }

            let mut raw = cells.get(active_idx).copied().unwrap_or("");
            active_idx += 1;

            if raw.is_empty() {
                match &parsed.modifier {
                    ColumnModifier::Default { value, .. } => {
                        set_path(&mut row, &parsed.path, value.clone())?;
                        continue;
                    }
                    ColumnModifier::Template {
                        prefix,
                        mid,
                        suffix,
                        default_inner: Some(di),
                        ..
                    } => {
                        let s = apply_template(prefix, mid.as_deref(), suffix, di)?;
                        set_path(&mut row, &parsed.path, JsonValue::String(s))?;
                        continue;
                    }
                    _ => {}
                }
                if column == 0 && ids {
                    return Err(Error::syntax("Missing string id."));
                }
                note_cell(raw, features.as_deref_mut());
                continue;
            }

            if let ColumnModifier::Template {
                prefix,
                mid,
                suffix,
                ..
            } = &parsed.modifier
            {
                if raw.starts_with('"') {
                    if let Some(f) = features.as_deref_mut() {
                        f.add(RuleFeatures::QUOTED);
                    }
                }
                let inner = decode_template_inner(raw)?;
                let s = apply_template(prefix, mid.as_deref(), suffix, &inner)?;
                set_path(&mut row, &parsed.path, JsonValue::String(s))?;
                continue;
            }

            if matches!(parsed.modifier, ColumnModifier::Default { .. }) {
                note_cell(raw, features.as_deref_mut());
                let val = read_cell(raw, row_depth + parsed.path.len(), features.as_deref_mut())?;
                set_path(&mut row, &parsed.path, val)?;
                continue;
            }

            if let ColumnModifier::Iso(iso) = &parsed.modifier {
                set_path(&mut row, &parsed.path, JsonValue::from(iso.expand(raw)?))?;
                continue;
            }

            if let Some(npd) = parsed.nullable_parent_depth {
                if raw == "null" {
                    set_path(&mut row, &parsed.path[..=npd], JsonValue::Null)?;
                    continue;
                }
            }

            if let Some(prefix) = prefixes.get(column) {
                if let Some(stripped) = raw.strip_prefix(prefix.as_str()) {
                    if column == 0 {
                        return Err(Error::syntax("Unexpected label in first column."));
                    }
                    raw = stripped;
                    if let Some(f) = features.as_deref_mut() {
                        f.add(RuleFeatures::LABELED_CELL);
                    }
                }
            }

            if !(column == 0 && ids) {
                note_cell(raw, features.as_deref_mut());
            }
            let val = if column == 0 && ids {
                JsonValue::String(JsonString::from(raw))
            } else {
                read_cell(raw, row_depth + parsed.path.len(), features.as_deref_mut())?
            };
            set_path(&mut row, &parsed.path, val)?;
        }

        read_named_fields(
            &cells,
            active_count,
            &mut row,
            row_depth,
            features.as_deref_mut(),
        )?;

        if keyed {
            let ek = entry_key.ok_or_else(|| Error::syntax("Invalid entry key."))?;
            if !safe_id(ek) || is_entry_lookalike(ek) {
                return Err(Error::syntax("Invalid entry key."));
            }
            set_unique(
                &mut result_obj,
                JsonString::from(ek),
                JsonValue::Object(row),
            )?;
        } else {
            result_arr.push(JsonValue::Object(row));
        }
    }

    if keyed {
        Ok(JsonValue::Object(result_obj))
    } else {
        Ok(JsonValue::Array(result_arr))
    }
}

fn read_count(text: &str) -> Result<usize, Error> {
    if text.is_empty() || !text.bytes().all(|b| b.is_ascii_digit()) {
        return Err(Error::syntax("Invalid table count."));
    }
    let count: u64 = text
        .parse()
        .map_err(|_| Error::syntax("Invalid table count."))?;
    if !(2..=MAX_SAFE_INTEGER).contains(&count) {
        return Err(Error::syntax("Invalid table count."));
    }
    usize::try_from(count).map_err(|_| Error::syntax("Invalid table count."))
}

pub(crate) fn match_root_count(line: &str) -> Option<&str> {
    let inner = line.strip_prefix('[')?.strip_suffix(']')?;
    if !inner.is_empty() && inner.bytes().all(|b| b.is_ascii_digit()) {
        Some(inner)
    } else {
        None
    }
}

fn read_block(
    lines: &[&str],
    start: usize,
    count: usize,
    keyed: bool,
    row_depth: usize,
    mut features: Option<&mut RuleFeatures>,
    extensions: &mut DocExtensions,
) -> Result<(JsonValue, usize), Error> {
    if !has_child_heading(lines.get(start).copied()) {
        let val = read_table(lines, start, count, keyed, row_depth, features, extensions)?;
        return Ok((val, start + count + 1));
    }
    let block = read_child_table(
        lines,
        start,
        count,
        keyed,
        row_depth,
        &mut |sub_lines, s, c, k, d| {
            read_table(sub_lines, s, c, k, d, features.as_deref_mut(), extensions)
        },
    )?;
    extensions.children = true;
    if let Some(f) = features {
        f.add(RuleFeatures::CHILD);
        if block.tagged {
            f.add(RuleFeatures::CHILD_TAG);
        }
    }
    Ok((block.value, block.next))
}

fn read_body(text: &str, features: &mut RuleFeatures) -> Result<(JsonValue, DocExtensions), Error> {
    let lines: Vec<&str> = text.split('\n').collect();
    let root_count = if lines.len() > 1 {
        match_root_count(lines[0])
    } else {
        None
    };

    let mut extensions = DocExtensions::default();
    let result: JsonValue;

    if let Some(rc) = root_count {
        let count = read_count(rc)?;
        let (val, next) = read_block(&lines, 1, count, false, 1, Some(features), &mut extensions)?;
        if lines.len() != next {
            return Err(Error::syntax("Row count mismatch."));
        }
        result = val;
    } else if text == "{}" {
        result = JsonValue::Object(JsonObject::new());
    } else if text.starts_with('[') {
        let parsed = read_cell(text, 0, Some(features))?;
        if !matches!(parsed, JsonValue::Array(_)) {
            return Err(Error::syntax("Expected a JSON array."));
        }
        result = parsed;
    } else {
        let mut root_obj = JsonObject::new();
        let mut parent_paths: HashSet<Vec<JsonString>> = HashSet::new();
        let mut index = 0;
        while index < lines.len() {
            let line = lines[index];
            index += 1;
            let Some(m) = match_entry(line, true)? else {
                return Err(Error::syntax("Expected root field."));
            };
            let mut path = Vec::with_capacity(m.keys.len());
            for raw_k in &m.keys {
                path.push(read_key(raw_k)?);
            }
            if path.len() > 1 {
                extensions.paths = true;
                features.add(RuleFeatures::PATH);
            }
            let value = if m.list_count.is_some() || m.keyed_count.is_some() {
                if !m.rest.is_empty() {
                    return Err(Error::syntax("Expected table header."));
                }
                let count_str = m.list_count.or(m.keyed_count).unwrap();
                let count = read_count(count_str)?;
                let (val, next) = read_block(
                    &lines,
                    index,
                    count,
                    m.keyed_count.is_some(),
                    path.len() + 1,
                    Some(features),
                    &mut extensions,
                )?;
                index = next;
                val
            } else {
                let Some(raw_val) = m.rest.strip_prefix(' ') else {
                    return Err(Error::syntax("Expected scalar field."));
                };
                if raw_val.starts_with('"') {
                    features.add(RuleFeatures::QUOTED);
                }
                read_cell(raw_val, path.len(), Some(features))?
            };
            set_entry_path(&mut root_obj, &path, value, &mut parent_paths)?;
        }
        result = JsonValue::Object(root_obj);
    }

    Ok((result, extensions))
}

pub(crate) struct ParsedDocument {
    pub value: JsonValue,
    features: RuleFeatures,
    extensions: DocExtensions,
}

impl ParsedDocument {
    fn has_v17_syntax(&self) -> bool {
        self.features
            .has(RuleFeatures::INLINE | RuleFeatures::ISO | RuleFeatures::DICT)
    }

    pub fn needs_v17(&self, text: &str) -> bool {
        if self.has_v17_syntax() {
            return true;
        }
        let matches = |format| {
            if format == FormatVersion::V1_6 {
                encode_compact(&self.value, CompactProfile::Ecma16) == text
            } else {
                encode_legacy_version(&self.value, format) == text
            }
        };
        if self.extensions.compact16 {
            return !matches(FormatVersion::V1_6);
        }
        if self.extensions.children {
            return !matches(FormatVersion::V1_5) && !matches(FormatVersion::V1_6);
        }
        !matches(FormatVersion::V1_4)
            && !matches(FormatVersion::V1_6)
            && !matches(FormatVersion::V1_3)
            && if self.extensions.paths {
                !matches(FormatVersion::V1_2)
            } else {
                !matches(FormatVersion::V1_1) && !matches(FormatVersion::V1_0)
            }
    }

    pub fn rules(&self, v17: bool) -> String {
        if v17 {
            rules17(self.features)
        } else {
            self.features.to_rules_string()
        }
    }
}

pub(crate) fn read_document(text: &str) -> Result<ParsedDocument, Error> {
    let mut features = RuleFeatures::default();
    let expanded;
    let body = if text.starts_with(DICT_PREFIX) {
        expanded = expand_dict(text)?;
        features.add(RuleFeatures::DICT);
        &expanded
    } else {
        text
    };
    let (value, extensions) = read_body(body, &mut features)?;
    Ok(ParsedDocument {
        value,
        features,
        extensions,
    })
}

fn read_canonical(text: &str) -> Result<(ParsedDocument, bool), Error> {
    let parsed = read_document(text)?;
    let v17 = parsed.needs_v17(text);
    if v17 && !matches!(encode17(&parsed.value), Ok(canonical) if canonical == text) {
        // Preserve documents written by the Rust 1.6 template planner.
        if !parsed.has_v17_syntax() && encode_compact(&parsed.value, CompactProfile::Rust16) == text
        {
            return Ok((parsed, false));
        }
        return Err(Error::syntax("Noncanonical Terset text."));
    }
    Ok((parsed, v17))
}

#[test]
fn encode_profile_names_and_default() {
    assert_eq!(EncodeProfile::default(), EncodeProfile::Compact);
    let err = "small".parse::<EncodeProfile>().unwrap_err();
    assert_eq!(err.kind(), ErrorKind::InvalidFormat);
    assert_eq!(
        err.to_string(),
        r#"profile must be "compact" or "readable"."#
    );
    assert_eq!(EncodeProfile::Compact.as_str(), "compact");
    assert_eq!(EncodeProfile::Readable.as_str(), "readable");
}

/// Reusable reading rules for documents encoded with these options.
pub fn static_rules(options: EncodeOptions) -> &'static str {
    use crate::cell_syntax::{RuleFeatures as F, RULES};
    use crate::format17_rules::static_compact_rules;
    use std::sync::LazyLock;

    static READABLE: LazyLock<String> = LazyLock::new(|| {
        let mut children = F::default();
        children.add(F::CHILD | F::CHILD_TAG);
        format!("{RULES} {}", children.to_rules_string())
    });
    static V16: LazyLock<String> = LazyLock::new(|| static_compact_rules(false));
    static V17: LazyLock<String> = LazyLock::new(|| static_compact_rules(true));
    match options.format {
        FormatVersion::V1_7 => &V17,
        FormatVersion::V1_6 => &V16,
        FormatVersion::V1_5 => &READABLE,
        _ => RULES,
    }
}
