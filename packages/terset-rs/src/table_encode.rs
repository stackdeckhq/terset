use std::collections::{BTreeMap, HashMap, HashSet};

use crate::compact::{
    choose_column_modifier, encode_modified_cell, format_modifier, ColumnModifier, CompactProfile,
};
use crate::entry_syntax::{
    is_entry_lookalike, is_simple_segment_json, key_text, safe_id_json, MAX_HEADER_SEGMENTS,
    NAMED_MARKER,
};
use crate::header_order::header_order;
use crate::json::stringify_json_string;
use crate::value::{JsonObject, JsonString, JsonValue};

const MIN_MIXED_SAVINGS_BYTES: usize = 256;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum LegacyFormat {
    V1_0,
    V1_1,
    V1_2,
    V1_3,
    V1_4,
}

#[derive(Debug, Default)]
pub(crate) struct Compact16Stats {
    pub used16: bool,
    pub saved_bytes: usize,
    pub profile: CompactProfile,
}

pub(crate) struct TableText {
    pub bytes: usize,
    pub parts: String,
}

pub(crate) struct TablePlan {
    pub headings: Vec<String>,
    pub named: bool,
    pub rows: Vec<String>,
    pub break_rows: HashSet<usize>,
    pub split_bytes: Option<usize>,
    pub active_positions: Vec<isize>,
    pub trim_trailing: bool,
}

struct Column<'a> {
    path: Vec<JsonString>,
    values: BTreeMap<usize, &'a JsonValue>,
    nullable_parent_depth: Option<usize>,
    sparse_flatten: bool,
}

fn same_keys(a: &[JsonString], b: &[&JsonString]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter().zip(b.iter()).all(|(x, y)| x == *y)
}

fn flatten<'a>(column: Column<'a>, min_present: usize, allow_nullable: bool) -> Vec<Column<'a>> {
    if column.values.len() < min_present {
        return vec![column];
    }
    if column.path.len() >= MAX_HEADER_SEGMENTS || !column.path.iter().all(is_simple_segment_json) {
        return vec![column];
    }

    let mut first: Option<&'a JsonObject> = None;
    let mut has_null = false;
    for &val in column.values.values() {
        match val {
            JsonValue::Object(obj) => {
                if first.is_none() {
                    first = Some(obj);
                }
            }
            JsonValue::Null if allow_nullable => {
                has_null = true;
            }
            _ => return vec![column],
        }
    }
    let Some(first_obj) = first else {
        return vec![column];
    };
    let mut keys: Vec<JsonString> = first_obj.ordered_keys().into_iter().cloned().collect();
    if keys.is_empty() || !keys.iter().all(is_simple_segment_json) {
        return vec![column];
    }

    let mut objects: BTreeMap<usize, &'a JsonObject> = BTreeMap::new();
    let mut null_rows: Vec<usize> = Vec::new();
    let mut uniform = true;

    for (&index, &val) in &column.values {
        if val.is_null() {
            null_rows.push(index);
            continue;
        }
        let JsonValue::Object(obj) = val else {
            return vec![column];
        };
        let row_keys = obj.ordered_keys();
        if row_keys.is_empty() {
            return vec![column];
        }
        if uniform && !same_keys(&keys, &row_keys) {
            if !allow_nullable {
                return vec![column];
            }
            uniform = false;
        }
        objects.insert(index, obj);
    }

    if objects.len() < min_present {
        return vec![column];
    }

    if !uniform {
        if objects.len() < 3 {
            return vec![column];
        }
        let obj_slice: Vec<&JsonObject> = objects.values().copied().collect();
        let Some(merged) = header_order(&obj_slice) else {
            return vec![column];
        };
        if merged.is_empty() || !merged.iter().all(is_simple_segment_json) {
            return vec![column];
        }
        keys = merged;
    }

    let first_key = &keys[0];
    if has_null {
        if column.nullable_parent_depth.is_some() {
            return vec![column];
        }
        for &obj in objects.values() {
            if obj.get_json(first_key).is_some_and(JsonValue::is_null) {
                return vec![column];
            }
        }
    }

    let nullable_depth = if has_null {
        Some(column.path.len() - 1)
    } else {
        column.nullable_parent_depth
    };

    static NULL_VALUE: JsonValue = JsonValue::Null;

    let mut result = Vec::new();
    for (key_index, key) in keys.into_iter().enumerate() {
        let mut child_values: BTreeMap<usize, &'a JsonValue> = BTreeMap::new();
        for (&index, &obj) in &objects {
            if let Some(v) = obj.get_json(&key) {
                child_values.insert(index, v);
            }
        }
        if has_null && key_index == 0 {
            for &index in &null_rows {
                child_values.insert(index, &NULL_VALUE);
            }
        }
        let mut child_path = column.path.clone();
        child_path.push(key);
        let sub_col = Column {
            path: child_path,
            values: child_values,
            nullable_parent_depth: if key_index == 0 { nullable_depth } else { None },
            sparse_flatten: !uniform || column.sparse_flatten,
        };
        result.extend(flatten(sub_col, min_present, allow_nullable && !has_null));
    }
    result
}

fn column_heading(column: &Column<'_>, typed_id: bool) -> String {
    if column.path.len() > 1 {
        let parts: Vec<String> = column
            .path
            .iter()
            .enumerate()
            .map(|(i, seg)| {
                let s = seg.as_str().unwrap();
                if column.nullable_parent_depth == Some(i) {
                    format!("{}?", s)
                } else {
                    s.to_owned()
                }
            })
            .collect();
        return parts.join(".");
    }
    let field = &column.path[0];
    if typed_id || field.as_str().map_or(true, |s| s.contains('.')) {
        stringify_json_string(field)
    } else {
        key_text(field)
    }
}

fn positional_cell(
    value: &JsonValue,
    id: bool,
    lone: bool,
    write_cell: &dyn Fn(&JsonValue) -> String,
) -> String {
    if let JsonValue::String(s) = value {
        if id {
            if let Some(st) = s.as_str() {
                return st.to_owned();
            }
        }
        if lone {
            if let Some(st) = s.as_str() {
                if is_entry_lookalike(st) {
                    return stringify_json_string(s);
                }
            }
        }
    }
    write_cell(value)
}

pub(crate) fn named_key(field: &JsonString) -> String {
    if is_simple_segment_json(field) {
        field.as_str().unwrap().to_owned()
    } else {
        stringify_json_string(field)
    }
}

#[allow(clippy::too_many_arguments)]
fn sparse_split(
    rows: &[&JsonObject],
    groups: &[Vec<Column<'_>>],
    values: &[BTreeMap<usize, &JsonValue>],
    fields: &[JsonString],
    first_sparse: usize,
    entry_keys: &[&JsonString],
    ids: bool,
    lone_ids: bool,
    write_cell: &dyn Fn(&JsonValue) -> String,
) -> (usize, usize) {
    let keyed = !entry_keys.is_empty();
    let base: isize = if keyed {
        ("@key".len() + entry_keys.iter().map(|k| 1 + k.len()).sum::<usize>()) as isize
    } else {
        -1
    };
    let marker_bytes = 1 + NAMED_MARKER.len();
    let empty_rows = if !keyed && first_sparse == 0 {
        rows.iter().filter(|r| r.is_empty()).count()
    } else {
        0
    };
    let named: Vec<usize> = fields[first_sparse..]
        .iter()
        .enumerate()
        .map(|(idx, field)| {
            let name_bytes = named_key(field).len() + 2;
            let mut bytes = 0usize;
            for &val in values[first_sparse + idx].values() {
                bytes += name_bytes + write_cell(val).len();
            }
            bytes
        })
        .collect();

    let column_bytes = |column: &Column<'_>, leading: bool, raw_id: bool, lone: bool| -> usize {
        let is_typed_id = leading && !keyed && column.path[0] == "id" && !raw_id;
        let mut bytes = 1 + column_heading(column, is_typed_id).len() + rows.len();
        for &val in column.values.values() {
            bytes += positional_cell(val, raw_id, lone, write_cell).len();
        }
        bytes
    };

    let first_group = &groups[0];
    let lone = !keyed && first_group.len() == 1;
    let position: Vec<usize> = groups
        .iter()
        .enumerate()
        .map(|(index, group)| {
            group
                .iter()
                .enumerate()
                .map(|(col_idx, column)| {
                    let leading = index == 0 && col_idx == 0;
                    column_bytes(column, leading, leading && ids, false)
                })
                .sum()
        })
        .collect();

    let lone_adjustment: isize = if lone && first_sparse <= 1 {
        column_bytes(&first_group[0], true, lone_ids, true) as isize - position[0] as isize
    } else {
        0
    };

    let mut named_bytes: usize = named.iter().sum();
    let mut positional_bytes: usize = position[..first_sparse].iter().sum();
    let mut legacy_bytes: usize = 0;
    let mut best_split = first_sparse;
    let mut best_bytes = usize::MAX;

    for split in first_sparse..=fields.len() {
        let adjustment: isize = if split == 0 {
            empty_rows as isize
        } else if split == 1 {
            lone_adjustment
        } else {
            0
        };
        let marker = if split < fields.len() {
            marker_bytes
        } else {
            0
        };
        let bytes = (base
            + positional_bytes as isize
            + named_bytes as isize
            + marker as isize
            + adjustment) as usize;
        if split == first_sparse {
            legacy_bytes = bytes;
        }
        let mixed = split > first_sparse && split < fields.len();
        if bytes < best_bytes
            && (!mixed || legacy_bytes.saturating_sub(bytes) >= MIN_MIXED_SAVINGS_BYTES)
        {
            best_split = split;
            best_bytes = bytes;
        }
        if let Some(&p) = position.get(split) {
            positional_bytes += p;
        }
        if let Some(&n) = named.get(split - first_sparse) {
            named_bytes -= n;
        }
    }

    (best_split, best_bytes)
}

pub(crate) fn table_header(headings: &[String], named: bool) -> String {
    if named {
        if headings.is_empty() {
            NAMED_MARKER.to_owned()
        } else {
            format!("{}\t{}", headings.join("\t"), NAMED_MARKER)
        }
    } else {
        headings.join("\t")
    }
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn encode_table(
    rows: &[&JsonObject],
    format: LegacyFormat,
    entry_keys: &[&JsonString],
    max_bytes: usize,
    write_cell: &dyn Fn(&JsonValue) -> String,
    compact16: bool,
    mut stats: Option<&mut Compact16Stats>,
) -> Option<TableText> {
    let plan = plan_table(
        rows,
        format,
        entry_keys,
        max_bytes,
        write_cell,
        false,
        compact16,
        None,
        stats.as_deref_mut(),
    )?;
    let header = table_header(&plan.headings, plan.named);
    let mut parts =
        String::with_capacity(header.len() + plan.rows.iter().map(|r| r.len() + 1).sum::<usize>());
    parts.push_str(&header);
    for row in &plan.rows {
        parts.push('\n');
        parts.push_str(row);
    }
    let actual_bytes = parts.len();
    if compact16 && !plan.break_rows.is_empty() {
        if let Some(sb) = plan.split_bytes {
            if actual_bytes != sb {
                if let Some(st) = stats {
                    st.used16 = true;
                }
            }
        }
    }
    let bytes = if compact16 {
        actual_bytes
    } else {
        plan.split_bytes.unwrap_or(actual_bytes)
    };
    Some(TableText { bytes, parts })
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn plan_table(
    rows: &[&JsonObject],
    format: LegacyFormat,
    entry_keys: &[&JsonString],
    max_bytes: usize,
    write_cell: &dyn Fn(&JsonValue) -> String,
    allow_singleton: bool,
    compact16: bool,
    skip_modifier_fields: Option<&HashSet<JsonString>>,
    stats: Option<&mut Compact16Stats>,
) -> Option<TablePlan> {
    let fields: Vec<JsonString> = if allow_singleton && rows.len() == 1 {
        rows[0].ordered_keys().into_iter().cloned().collect()
    } else {
        header_order(rows)?
    };
    if fields.is_empty() {
        return None;
    }

    let keyed = !entry_keys.is_empty();
    let sparse = matches!(format, LegacyFormat::V1_3 | LegacyFormat::V1_4);

    let field_index: HashMap<&JsonString, usize> =
        fields.iter().enumerate().map(|(i, f)| (f, i)).collect();
    let mut values: Vec<BTreeMap<usize, &JsonValue>> =
        (0..fields.len()).map(|_| BTreeMap::new()).collect();
    for (row_idx, row) in rows.iter().enumerate() {
        for (key, val) in row.ordered_entries() {
            if let Some(&fi) = field_index.get(key) {
                values[fi].insert(row_idx, val);
            }
        }
    }

    let first_sparse: Option<usize> = if format == LegacyFormat::V1_0 {
        None
    } else {
        values.iter().position(|col| col.len() < rows.len())
    };
    let mut split = first_sparse.unwrap_or(fields.len());
    if !sparse && split == fields.len() && rows.len().saturating_mul(fields.len() - 1) >= max_bytes
    {
        return None;
    }

    let group_count = if sparse { fields.len() } else { split };
    let groups: Vec<Vec<Column<'_>>> = (0..group_count)
        .map(|index| {
            let col = Column {
                path: vec![fields[index].clone()],
                values: values[index].clone(),
                nullable_parent_depth: None,
                sparse_flatten: false,
            };
            flatten(col, if sparse { 2 } else { rows.len() }, compact16)
        })
        .collect();

    let first_col = groups.first().and_then(|g| g.first());
    let ids = !keyed
        && first_col.is_some_and(|c| c.path.len() == 1)
        && fields[0] == "id"
        && rows.iter().all(|row| {
            let ordered = row.ordered_entries();
            if let Some(&(k, JsonValue::String(s))) = ordered.first() {
                k == "id" && safe_id_json(s)
            } else {
                false
            }
        });
    let lone_ids = ids
        && first_col.is_some_and(|c| {
            c.values.values().all(|v| match v {
                JsonValue::String(s) => s.as_str().is_some_and(|st| !is_entry_lookalike(st)),
                _ => false,
            })
        });

    let mut split_bytes: Option<usize> = None;
    if sparse {
        if let Some(fs) = first_sparse {
            let (best_split, best_bytes) = sparse_split(
                rows, &groups, &values, &fields, fs, entry_keys, ids, lone_ids, write_cell,
            );
            if !compact16 && best_bytes >= max_bytes {
                return None;
            }
            split = best_split;
            split_bytes = Some(best_bytes);
        }
    }

    let mut columns: Vec<Column<'_>> = groups.into_iter().take(split).flatten().collect();

    let mut break_rows: HashSet<usize> = HashSet::new();
    let mut widest_break = 0usize;
    if format == LegacyFormat::V1_4
        && !keyed
        && columns.len() >= 4
        && first_sparse == Some(0)
        && !columns.iter().any(|c| c.nullable_parent_depth.is_some())
    {
        for (index, row) in rows.iter().enumerate() {
            if columns[0].values.contains_key(&index) {
                continue;
            }
            let size = row.len();
            if size == 0 || size >= columns.len() {
                continue;
            }
            let filled = columns
                .iter()
                .filter(|c| c.values.contains_key(&index))
                .count();
            if filled * 2 < columns.len() {
                break_rows.insert(index);
                widest_break = widest_break.max(size);
            }
        }
    }

    if !break_rows.is_empty() {
        let live_count = columns
            .iter()
            .filter(|c| c.values.keys().any(|idx| !break_rows.contains(idx)))
            .count();
        if live_count > widest_break {
            columns.retain(|c| c.values.keys().any(|idx| !break_rows.contains(idx)));
        }
    }

    let profile = stats
        .as_ref()
        .map_or(CompactProfile::Rust16, |stats| stats.profile);
    let mut modifiers: Vec<ColumnModifier> = columns
        .iter()
        .enumerate()
        .map(|(index, column)| {
            if !compact16 || !break_rows.is_empty() {
                return ColumnModifier::None;
            }
            if column.path.len() == 1
                && skip_modifier_fields.is_some_and(|s| s.contains(&column.path[0]))
            {
                return ColumnModifier::None;
            }
            if column.nullable_parent_depth.is_some() {
                return ColumnModifier::None;
            }
            let is_raw_id = index == 0 && ids;
            choose_column_modifier(
                &column.values,
                rows.len(),
                write_cell,
                is_raw_id,
                true,
                None,
                profile,
            )
        })
        .collect();

    let active_count = modifiers.iter().filter(|m| !m.is_hoisted()).count();
    let lone = !keyed && active_count == 1;
    let lone_fn = |text: &str| is_entry_lookalike(text);
    if compact16 && lone {
        for (i, col) in columns.iter().enumerate() {
            if !modifiers[i].is_hoisted() && matches!(modifiers[i], ColumnModifier::Template { .. })
            {
                let is_raw_id = i == 0 && ids;
                modifiers[i] = choose_column_modifier(
                    &col.values,
                    rows.len(),
                    write_cell,
                    is_raw_id,
                    true,
                    Some(&lone_fn),
                    profile,
                );
            }
        }
    }

    let first_mod_none = modifiers.first().map_or(true, ColumnModifier::is_none);
    let raw_ids = (if lone { lone_ids } else { ids }) && first_mod_none;
    let base_headings: Vec<String> = columns
        .iter()
        .enumerate()
        .map(|(index, column)| {
            let is_typed_id =
                index == 0 && !keyed && fields[0] == "id" && !raw_ids && first_mod_none;
            column_heading(column, is_typed_id)
        })
        .collect();

    let mut headings: Vec<String> = base_headings
        .iter()
        .enumerate()
        .map(|(index, h)| format!("{}{}", h, format_modifier(&modifiers[index])))
        .collect();
    if break_rows.is_empty()
        && split == fields.len()
        && headings.last().map(String::as_str) == Some(NAMED_MARKER)
    {
        if let Some(last) = modifiers.last_mut() {
            *last = ColumnModifier::None;
        }
        if let (Some(last_h), Some(last_base)) = (headings.last_mut(), base_headings.last()) {
            *last_h = last_base.clone();
        }
    }

    let labels: Vec<Option<String>> = if !break_rows.is_empty() {
        columns
            .iter()
            .enumerate()
            .map(|(index, column)| {
                if index == 0 {
                    return None;
                }
                let prefix = format!("{}=", base_headings[index]);
                let mut numeric = true;
                for (&row_idx, &val) in &column.values {
                    if break_rows.contains(&row_idx) {
                        return Some(prefix);
                    }
                    if !matches!(val, JsonValue::Number(_)) {
                        numeric = false;
                    }
                }
                if numeric {
                    Some(prefix)
                } else {
                    None
                }
            })
            .collect()
    } else {
        Vec::new()
    };

    let mut active_positions: Vec<isize> = Vec::with_capacity(columns.len() + usize::from(keyed));
    let mut next_active: isize = if keyed { 1 } else { 0 };
    if keyed {
        headings.insert(0, "@key".to_owned());
        active_positions.push(0);
    }
    for mod_ in &modifiers {
        if mod_.is_hoisted() {
            active_positions.push(-1);
        } else {
            active_positions.push(next_active);
            next_active += 1;
        }
    }

    let names: HashMap<&JsonString, String> =
        fields[split..].iter().map(|f| (f, named_key(f))).collect();
    let named = !break_rows.is_empty() || split < fields.len();
    let has_sparse_flatten = compact16 && columns.iter().any(|c| c.sparse_flatten);
    let has_mod = compact16
        && (modifiers.iter().any(|m| !m.is_none())
            || columns.iter().any(|c| c.nullable_parent_depth.is_some()));

    if has_mod || has_sparse_flatten {
        if let Some(st) = stats {
            st.used16 = true;
            let mod_count = modifiers.iter().filter(|m| !m.is_none()).count();
            if mod_count > 0 {
                st.saved_bytes += mod_count * rows.len();
            }
        }
    }

    let trim_trailing = has_mod && !named;
    let lone_check_opt: Option<&dyn Fn(&str) -> bool> = if lone { Some(&lone_fn) } else { None };

    let mut lines: Vec<String> = Vec::with_capacity(rows.len());
    for (index, row) in rows.iter().enumerate() {
        if break_rows.contains(&index) {
            let line = row
                .ordered_entries()
                .into_iter()
                .map(|(k, v)| format!("{}={}", named_key(k), write_cell(v)))
                .collect::<Vec<_>>()
                .join("\t");
            lines.push(line);
            continue;
        }
        let mut cells: Vec<String> = Vec::with_capacity(active_count + usize::from(keyed));
        if keyed {
            cells.push(entry_keys[index].as_str().unwrap().to_owned());
        }
        for (position, column) in columns.iter().enumerate() {
            let mod_ = &modifiers[position];
            if mod_.is_hoisted() {
                continue;
            }
            let Some(&val) = column.values.get(&index) else {
                cells.push(String::new());
                continue;
            };
            if !mod_.is_none() {
                cells.push(encode_modified_cell(val, mod_, write_cell, lone_check_opt));
                continue;
            }
            let raw = positional_cell(val, position == 0 && raw_ids, lone, write_cell);
            if let Some(Some(label)) = labels.get(position) {
                cells.push(format!("{}{}", label, raw));
                continue;
            }
            if !break_rows.is_empty() {
                if let JsonValue::String(s) = val {
                    let prefix = format!("{}=", base_headings[position]);
                    if raw.starts_with(&prefix) {
                        cells.push(stringify_json_string(s));
                        continue;
                    }
                }
            }
            cells.push(raw);
        }
        if !names.is_empty() {
            for (key, val) in row.ordered_entries() {
                if let Some(name) = names.get(key) {
                    cells.push(format!("{}={}", name, write_cell(val)));
                }
            }
        }
        if trim_trailing {
            while cells.last().is_some_and(String::is_empty) {
                cells.pop();
            }
        }
        lines.push(cells.join("\t"));
    }

    let final_split_bytes = if !break_rows.is_empty() {
        split_bytes
    } else {
        None
    };
    Some(TablePlan {
        headings,
        named,
        rows: lines,
        break_rows,
        split_bytes: final_split_bytes,
        active_positions,
        trim_trailing,
    })
}
