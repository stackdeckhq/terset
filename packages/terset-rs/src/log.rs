//! Terset Log version 1.

use std::borrow::Borrow;
use std::collections::{HashMap, HashSet};
use std::convert::Infallible;
use std::fmt;

use crate::entry_syntax::{is_simple_segment, is_trouble_char, quoted_end, safe_id, set_path};
use crate::json::{
    format_js_number, parse_json_string_literal, stringify_json_str, stringify_json_string,
};
use crate::{
    read_rows, JsonObject, JsonString, JsonValue, WriteColumn, WriteColumnType, WriteDefault,
    WriteOptions,
};

const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;

/// A Log operation failed with a stable version 1 code.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LogError {
    code: &'static str,
    message: String,
}

impl LogError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }

    /// Returns the exact Log version 1 error code.
    pub fn code(&self) -> &'static str {
        self.code
    }
}

impl fmt::Display for LogError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for LogError {}

impl From<Infallible> for LogError {
    fn from(value: Infallible) -> Self {
        match value {}
    }
}

/// A Log column uses the same field declaration as the write profile.
pub type LogColumn = WriteColumn;

/// Flags for the canonical Log header and rows.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct LogOptions {
    /// Drop trailing empty cells.
    pub trim_trailing_tabs: bool,
    /// Write booleans as 1 and 0.
    pub short_booleans: bool,
}

/// Whole rows to keep when slicing a log.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogSlice {
    /// Keep the first count rows.
    Head { count: u64 },
    /// Keep the last count rows.
    Tail { count: u64 },
    /// Keep rows starting at start and ending before end.
    Range { start: u64, end: u64 },
}

/// A batch of JSON records or a model answer in write-profile format.
#[derive(Debug, Clone, Copy)]
pub enum LogInput<'a> {
    /// Every item in the batch must be a writable object.
    Records(&'a [JsonValue]),
    /// Answer rows followed by END_ROWS.
    Answer(&'a str),
}

impl<'a> From<&'a [JsonValue]> for LogInput<'a> {
    fn from(records: &'a [JsonValue]) -> Self {
        Self::Records(records)
    }
}

impl<'a> From<&'a str> for LogInput<'a> {
    fn from(answer: &'a str) -> Self {
        Self::Answer(answer)
    }
}

/// The decoded records and original lines of a valid log.
#[derive(Debug, Clone, PartialEq)]
pub struct Log<'a> {
    /// The original header without its LF.
    pub header: &'a str,
    /// Parsed column declarations, in header order.
    pub columns: Vec<LogColumn>,
    /// Parsed marker flags.
    pub options: LogOptions,
    /// The original row lines without their LFs.
    pub rows: Vec<&'a str>,
    /// Decoded records in row order.
    pub records: Vec<JsonObject>,
}

fn column_kind(text: &str) -> Option<WriteColumnType> {
    match text {
        "string" => Some(WriteColumnType::String),
        "number" => Some(WriteColumnType::Number),
        "boolean" => Some(WriteColumnType::Boolean),
        _ => None,
    }
}

impl TryFrom<&JsonValue> for LogColumn {
    type Error = LogError;

    /// Read a column declaration from JSON, including validation of its field types.
    fn try_from(value: &JsonValue) -> Result<Self, Self::Error> {
        let bad = || LogError::new("schema", "Invalid column declaration");
        let obj = value.as_object().ok_or_else(bad)?;
        let path = obj
            .get("path")
            .and_then(JsonValue::as_str)
            .ok_or_else(bad)?;
        let kind = obj
            .get("type")
            .and_then(JsonValue::as_str)
            .and_then(column_kind)
            .ok_or_else(bad)?;
        let mut column = Self::new(path, kind);
        for (key, value) in obj.iter() {
            match key.as_str() {
                Some("path" | "type") => {}
                Some("nullable") => column.nullable = value.as_bool().ok_or_else(bad)?,
                Some("prefix") => column.prefix = Some(value.as_str().ok_or_else(bad)?.to_owned()),
                Some("suffix") => column.suffix = Some(value.as_str().ok_or_else(bad)?.to_owned()),
                Some("default") => {
                    column.default = Some(match value {
                        JsonValue::String(value) => {
                            WriteDefault::String(value.as_str().ok_or_else(bad)?.to_owned())
                        }
                        JsonValue::Number(value) => WriteDefault::Number(*value),
                        JsonValue::Bool(value) => WriteDefault::Boolean(*value),
                        _ => return Err(bad()),
                    });
                }
                _ => return Err(bad()),
            }
        }
        if !valid_column(&column) {
            return Err(bad());
        }
        Ok(column)
    }
}

impl TryFrom<&JsonValue> for LogOptions {
    type Error = LogError;

    /// Read the optional trimTrailingTabs and shortBooleans flags from JSON.
    fn try_from(value: &JsonValue) -> Result<Self, Self::Error> {
        let bad = || LogError::new("schema", "Invalid log options");
        let mut options = Self::default();
        for (key, value) in value.as_object().ok_or_else(bad)?.iter() {
            let flag = value.as_bool().ok_or_else(bad)?;
            match key.as_str() {
                Some("trimTrailingTabs") => options.trim_trailing_tabs = flag,
                Some("shortBooleans") => options.short_booleans = flag,
                _ => return Err(bad()),
            }
        }
        Ok(options)
    }
}

impl TryFrom<&JsonValue> for LogSlice {
    type Error = LogError;

    /// Read a slice selector from JSON.
    fn try_from(value: &JsonValue) -> Result<Self, Self::Error> {
        let bad = || LogError::new("argument", "Invalid slice");
        let obj = value.as_object().ok_or_else(bad)?;
        let size = |key| {
            let number = obj.get(key).and_then(JsonValue::as_f64).ok_or_else(bad)?;
            if (0.0..=MAX_SAFE_INTEGER as f64).contains(&number) && number.fract() == 0.0 {
                Ok(number as u64)
            } else {
                Err(bad())
            }
        };
        match (obj.get("kind").and_then(JsonValue::as_str), obj.len()) {
            (Some("head"), 2) => Ok(Self::Head {
                count: size("count")?,
            }),
            (Some("tail"), 2) => Ok(Self::Tail {
                count: size("count")?,
            }),
            (Some("range"), 3) => {
                let (start, end) = (size("start")?, size("end")?);
                if start > end {
                    return Err(bad());
                }
                Ok(Self::Range { start, end })
            }
            _ => Err(bad()),
        }
    }
}

struct Schema<'a> {
    columns: &'a [LogColumn],
    paths: Vec<Vec<JsonString>>,
    fields: HashMap<&'a str, Option<HashSet<&'a str>>>,
    options: LogOptions,
}

fn valid_number(value: f64) -> bool {
    value.is_finite() && !(value == 0.0 && value.is_sign_negative())
}

fn valid_column(column: &LogColumn) -> bool {
    let mut parts = column.path.split('.');
    parts.next().is_some_and(is_simple_segment)
        && parts.next().map_or(true, is_simple_segment)
        && parts.next().is_none()
        && (column.kind == WriteColumnType::String
            || (column.prefix.is_none() && column.suffix.is_none()))
        && match (&column.default, column.kind) {
            (None, _)
            | (Some(WriteDefault::String(_)), WriteColumnType::String)
            | (Some(WriteDefault::Boolean(_)), WriteColumnType::Boolean) => true,
            (Some(WriteDefault::Number(value)), WriteColumnType::Number) => valid_number(*value),
            _ => false,
        }
}

fn prepare(columns: &[LogColumn], options: LogOptions) -> Result<Schema<'_>, LogError> {
    let bad = || {
        LogError::new(
            "schema",
            "Expected valid, unique columns without field and parent conflicts",
        )
    };
    if columns.is_empty() {
        return Err(bad());
    }
    let mut fields = HashMap::new();
    let mut paths = Vec::with_capacity(columns.len());
    for column in columns {
        if !valid_column(column) {
            return Err(bad());
        }
        if let Some((root, child)) = column.path.split_once('.') {
            let children = fields.entry(root).or_insert_with(|| Some(HashSet::new()));
            if !children.as_mut().ok_or_else(bad)?.insert(child) {
                return Err(bad());
            }
            paths.push(vec![JsonString::from(root), JsonString::from(child)]);
        } else {
            if fields.insert(column.path.as_str(), None).is_some() {
                return Err(bad());
            }
            paths.push(vec![JsonString::from(column.path.as_str())]);
        }
    }
    Ok(Schema {
        columns,
        paths,
        fields,
        options,
    })
}

fn header_value(text: &str) -> String {
    if safe_id(text) && !text.starts_with('"') && !text.contains(['*', '=']) {
        text.to_owned()
    } else {
        stringify_json_str(text)
    }
}

fn column_spec(column: &LogColumn) -> String {
    let kind = match column.kind {
        WriteColumnType::String => "string",
        WriteColumnType::Number => "number",
        WriteColumnType::Boolean => "boolean",
    };
    let mut cell = format!("{}:{kind}", column.path);
    if column.nullable {
        cell.push('?');
    }
    let prefix = column.prefix.as_deref().unwrap_or_default();
    let suffix = column.suffix.as_deref().unwrap_or_default();
    if !prefix.is_empty() || !suffix.is_empty() {
        cell.push('~');
        if !prefix.is_empty() {
            cell.push_str(&header_value(prefix));
        }
        cell.push('*');
        if !suffix.is_empty() {
            cell.push_str(&header_value(suffix));
        }
    }
    if let Some(default) = &column.default {
        cell.push('=');
        cell.push_str(&match default {
            WriteDefault::String(value) => header_value(value),
            WriteDefault::Number(value) => format_js_number(*value),
            WriteDefault::Boolean(value) => value.to_string(),
        });
    }
    cell
}

fn header_line(schema: &Schema<'_>) -> String {
    let marker = match (
        schema.options.trim_trailing_tabs,
        schema.options.short_booleans,
    ) {
        (false, false) => "@log",
        (true, false) => "@log:trim",
        (false, true) => "@log:bool01",
        (true, true) => "@log:trim,bool01",
    };
    let mut text = String::new();
    for column in schema.columns {
        text.push_str(&column_spec(column));
        text.push('\t');
    }
    text.push_str(marker);
    text.push('\n');
    text
}

fn parse_header_value<'a>(rest: &mut &'a str, stop: Option<char>) -> Option<String> {
    if rest.starts_with('"') {
        let end = quoted_end(rest, 0)?;
        let value = parse_json_string_literal(&rest[..end], false).ok()?;
        *rest = &rest[end..];
        return Some(value.as_str()?.to_owned());
    }
    let end = stop.and_then(|stop| rest.find(stop)).unwrap_or(rest.len());
    let value = &rest[..end];
    *rest = &rest[end..];
    Some(value.to_owned())
}

fn parse_column(cell: &str) -> Result<LogColumn, LogError> {
    let bad = || LogError::new("header", format!("Invalid column {cell:?}"));
    let (path, mut rest) = cell.split_once(':').ok_or_else(bad)?;
    let end = rest.find(['?', '~', '=']).unwrap_or(rest.len());
    let kind = column_kind(&rest[..end]).ok_or_else(bad)?;
    let mut column = LogColumn::new(path, kind);
    rest = &rest[end..];
    if let Some(after) = rest.strip_prefix('?') {
        column.nullable = true;
        rest = after;
    }
    if let Some(after) = rest.strip_prefix('~') {
        if kind != WriteColumnType::String {
            return Err(bad());
        }
        rest = after;
        let prefix = parse_header_value(&mut rest, Some('*')).ok_or_else(bad)?;
        rest = rest.strip_prefix('*').ok_or_else(bad)?;
        let suffix = parse_header_value(&mut rest, Some('=')).ok_or_else(bad)?;
        column.prefix = (!prefix.is_empty()).then_some(prefix);
        column.suffix = (!suffix.is_empty()).then_some(suffix);
    }
    if let Some(after) = rest.strip_prefix('=') {
        rest = after;
        column.default = Some(match kind {
            WriteColumnType::String => {
                WriteDefault::String(parse_header_value(&mut rest, None).ok_or_else(bad)?)
            }
            WriteColumnType::Number => {
                let value = parse_number(rest).ok_or_else(bad)?;
                rest = "";
                WriteDefault::Number(value)
            }
            WriteColumnType::Boolean => {
                let value = parse_boolean(rest, false).ok_or_else(bad)?;
                rest = "";
                WriteDefault::Boolean(value)
            }
        });
    }
    if !rest.is_empty() || !valid_column(&column) || column_spec(&column) != cell {
        return Err(bad());
    }
    Ok(column)
}

fn parse_header(header: &str) -> Result<(Vec<LogColumn>, LogOptions), LogError> {
    let bad = || LogError::new("header", "A log needs columns and a final @log marker");
    let (cells, marker) = header.rsplit_once('\t').ok_or_else(bad)?;
    let (trim_trailing_tabs, short_booleans) = match marker {
        "@log" => (false, false),
        "@log:trim" => (true, false),
        "@log:bool01" => (false, true),
        "@log:trim,bool01" => (true, true),
        _ => return Err(bad()),
    };
    let cols = cells
        .split('\t')
        .map(parse_column)
        .collect::<Result<Vec<_>, _>>()?;
    Ok((
        cols,
        LogOptions {
            trim_trailing_tabs,
            short_booleans,
        },
    ))
}

fn parse_number(cell: &str) -> Option<f64> {
    // The JSON parser accepts framing whitespace. A numeric cell cannot have any.
    if !cell
        .bytes()
        .all(|b| matches!(b, b'0'..=b'9' | b'+' | b'-' | b'.' | b'e' | b'E'))
    {
        return None;
    }
    let value = JsonValue::parse_json(cell).ok()?.as_f64()?;
    let mantissa = cell.split(['e', 'E']).next()?;
    if !valid_number(value) || (value == 0.0 && !mantissa.bytes().all(|b| matches!(b, b'0' | b'.')))
    {
        return None;
    }
    Some(value)
}

fn parse_boolean(cell: &str, short: bool) -> Option<bool> {
    match (cell, short) {
        ("true", _) | ("1", true) => Some(true),
        ("false", _) | ("0", true) => Some(false),
        _ => None,
    }
}

fn read_cell(cell: &str, column: &LogColumn, short: bool) -> Result<Option<JsonValue>, LogError> {
    if cell.is_empty() {
        let value = column.default.as_ref().map(|value| match value {
            WriteDefault::String(text) => JsonValue::from(text.as_str()),
            WriteDefault::Number(number) => JsonValue::Number(*number),
            WriteDefault::Boolean(boolean) => JsonValue::Bool(*boolean),
        });
        return Ok(value);
    }
    if column.nullable && cell == "null" {
        return Ok(Some(JsonValue::Null));
    }
    let bad = || LogError::new("cell", format!("Invalid value in column {}", column.path));
    let value = match column.kind {
        WriteColumnType::Number => JsonValue::Number(parse_number(cell).ok_or_else(bad)?),
        WriteColumnType::Boolean => JsonValue::Bool(parse_boolean(cell, short).ok_or_else(bad)?),
        WriteColumnType::String => {
            let text = if cell.starts_with('"') {
                parse_json_string_literal(cell, true).map_err(|_| bad())?
            } else {
                JsonString::from(cell)
            };
            let prefix = column.prefix.as_deref().unwrap_or_default();
            let suffix = column.suffix.as_deref().unwrap_or_default();
            let text = if prefix.is_empty() && suffix.is_empty() {
                text
            } else {
                let bytes = [prefix.as_bytes(), text.as_bytes(), suffix.as_bytes()].concat();
                JsonString::from_wtf8(bytes)
            };
            JsonValue::String(text)
        }
    };
    Ok(Some(value))
}

fn write_cell(
    value: Option<&JsonValue>,
    column: &LogColumn,
    short: bool,
) -> Result<String, LogError> {
    let bad = || {
        LogError::new(
            "record",
            format!("Invalid or missing value in column {}", column.path),
        )
    };
    let default = &column.default;
    match (value, column.kind) {
        (None, _) if default.is_none() => Ok(String::new()),
        (Some(JsonValue::Null), _) if column.nullable => Ok("null".to_owned()),
        (Some(JsonValue::Number(value)), WriteColumnType::Number) if valid_number(*value) => {
            if matches!(default, Some(WriteDefault::Number(n)) if n == value) {
                Ok(String::new())
            } else {
                Ok(format_js_number(*value))
            }
        }
        (Some(JsonValue::Bool(value)), WriteColumnType::Boolean) => {
            if matches!(default, Some(WriteDefault::Boolean(b)) if b == value) {
                Ok(String::new())
            } else if short {
                Ok(if *value { "1" } else { "0" }.to_owned())
            } else {
                Ok(value.to_string())
            }
        }
        (Some(JsonValue::String(value)), WriteColumnType::String) => {
            if matches!(default, Some(WriteDefault::String(s)) if value.as_str() == Some(s)) {
                return Ok(String::new());
            }
            let prefix = column.prefix.as_deref().unwrap_or_default().as_bytes();
            let suffix = column.suffix.as_deref().unwrap_or_default().as_bytes();
            let text = value
                .as_bytes()
                .strip_prefix(prefix)
                .and_then(|rest| rest.strip_suffix(suffix))
                .ok_or_else(bad)?;
            if let Ok(bare) = std::str::from_utf8(text) {
                if !bare.is_empty()
                    && !bare.starts_with('"')
                    && !(column.nullable && bare == "null")
                    && !bare.chars().any(is_trouble_char)
                {
                    return Ok(bare.to_owned());
                }
                return Ok(stringify_json_str(bare));
            }
            Ok(stringify_json_string(&JsonString::from_wtf8(text.to_vec())))
        }
        _ => Err(bad()),
    }
}

fn write_row(record: &JsonObject, schema: &Schema<'_>) -> Result<String, LogError> {
    for (key, value) in record.iter() {
        let fields = key
            .as_str()
            .and_then(|key| schema.fields.get(key))
            .ok_or_else(|| LogError::new("record", format!("Field {key:?} has no column")))?;
        if let Some(children) = fields {
            let nested = value.as_object().filter(|obj| !obj.is_empty());
            if !nested.is_some_and(|obj| {
                obj.iter()
                    .all(|(key, _)| key.as_str().is_some_and(|key| children.contains(key)))
            }) {
                return Err(LogError::new(
                    "record",
                    format!("Empty nested object or invalid field under {key:?}"),
                ));
            }
        }
    }

    let mut row = String::new();
    for (i, (column, path)) in schema.columns.iter().zip(&schema.paths).enumerate() {
        if i > 0 {
            row.push('\t');
        }
        let value = record.get_json(&path[0]);
        let value = match path.get(1) {
            Some(child) => value
                .and_then(JsonValue::as_object)
                .and_then(|obj| obj.get_json(child)),
            None => value,
        };
        row.push_str(&write_cell(value, column, schema.options.short_booleans)?);
    }
    if schema.options.trim_trailing_tabs {
        row.truncate(row.trim_end_matches('\t').len());
    }
    if matches!(row.as_str(), "END_ROWS" | "---") || is_fence_line(&row) {
        return Ok(stringify_json_str(&row));
    }
    Ok(row)
}

fn is_fence_line(row: &str) -> bool {
    row.strip_prefix("\x60\x60\x60").is_some_and(|rest| {
        rest.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
    })
}

fn write_json_row(record: &JsonValue, schema: &Schema<'_>) -> Result<String, LogError> {
    let record = record
        .as_object()
        .ok_or_else(|| LogError::new("record", "Expected a record object"))?;
    write_row(record, schema)
}

/// Create a Log version 1 header followed by LF.
pub fn create_log(columns: &[LogColumn], options: Option<&LogOptions>) -> Result<String, LogError> {
    Ok(header_line(&prepare(
        columns,
        options.copied().unwrap_or_default(),
    )?))
}

/// Read the complete log and enforce canonical byte spelling.
pub fn read_log(text: &str) -> Result<Log<'_>, LogError> {
    if text.is_empty() {
        return Err(LogError::new("empty", "Empty log"));
    }
    if text.contains('\r') {
        return Err(LogError::new("line-ending", "CR in a log"));
    }
    let lines = text
        .strip_suffix('\n')
        .ok_or_else(|| LogError::new("unterminated", "A log ends with LF"))?;
    let mut lines = lines.split('\n');
    let header = lines.next().unwrap_or_default();
    let (columns, options) = parse_header(header)?;
    let schema = prepare(&columns, options)?;
    let mut rows = Vec::new();
    let mut records = Vec::new();
    for (index, row) in lines.enumerate() {
        let count = row.split('\t').count();
        let width = columns.len();
        if count > width || (!options.trim_trailing_tabs && count != width) {
            return Err(LogError::new(
                "width",
                format!("Wrong cell count on row {}", index + 1),
            ));
        }
        let mut cells = row.split('\t');
        let mut record = JsonObject::new();
        for (column, path) in columns.iter().zip(&schema.paths) {
            let cell = cells.next().unwrap_or_default();
            if let Some(value) = read_cell(cell, column, options.short_booleans)? {
                set_path(&mut record, path, value)
                    .map_err(|err| LogError::new("schema", err.message()))?;
            }
        }
        if write_row(&record, &schema)? != row {
            return Err(LogError::new(
                "canonical",
                format!("Noncanonical row {}", index + 1),
            ));
        }
        rows.push(row);
        records.push(record);
    }
    Ok(Log {
        header,
        columns,
        options,
        rows,
        records,
    })
}

/// Append records or a write-profile answer as canonical rows.
pub fn append_log<'a>(text: &str, input: impl Into<LogInput<'a>>) -> Result<String, LogError> {
    let log = read_log(text)?;
    let schema = prepare(&log.columns, log.options)?;
    let mut result = text.to_owned();
    match input.into() {
        LogInput::Records(records) => {
            for record in records {
                result.push_str(&write_json_row(record, &schema)?);
                result.push('\n');
            }
        }
        LogInput::Answer(answer) => {
            let options = WriteOptions {
                trim_trailing_tabs: Some(log.options.trim_trailing_tabs),
                short_booleans: Some(log.options.short_booleans),
                ..WriteOptions::default()
            };
            let records = read_rows(answer, &log.columns, Some(&options))
                .map_err(|err| LogError::new("answer", err.message()))?;
            for record in records {
                result.push_str(&write_row(&record, &schema)?);
                result.push('\n');
            }
        }
    }
    Ok(result)
}

/// Select whole rows after validating the entire log. Accepts a typed selector or JSON.
pub fn slice_log<S>(text: &str, selection: S) -> Result<String, LogError>
where
    S: TryInto<LogSlice>,
    LogError: From<S::Error>,
{
    let log = read_log(text)?;
    let clamp = |value: u64| {
        if value <= MAX_SAFE_INTEGER {
            Ok(usize::try_from(value)
                .unwrap_or(usize::MAX)
                .min(log.rows.len()))
        } else {
            Err(LogError::new(
                "argument",
                "Slice indices must be safe integers",
            ))
        }
    };
    let rows = match selection.try_into()? {
        LogSlice::Head { count } => &log.rows[..clamp(count)?],
        LogSlice::Tail { count } => &log.rows[log.rows.len() - clamp(count)?..],
        LogSlice::Range { start, end } if start <= end => &log.rows[clamp(start)?..clamp(end)?],
        LogSlice::Range { .. } => return Err(LogError::new("argument", "Invalid slice range")),
    };
    let mut result = format!("{}\n", log.header);
    for row in rows {
        result.push_str(row);
        result.push('\n');
    }
    Ok(result)
}

/// Fit Log guidance using only the header.
pub fn log_rules_for(text: &str) -> Result<String, LogError> {
    let (columns, options) = parse_header(text.split('\n').next().unwrap_or_default())?;
    prepare(&columns, options)?;
    let mut rules = vec!["The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type."];
    let defaults = columns.iter().filter(|col| col.default.is_some()).count();
    if defaults == 0 {
        rules.push("Empty cells mean absent.");
    } else if defaults < columns.len() {
        rules.push("An empty cell means absent, unless its column has a default.");
    }
    if columns
        .iter()
        .any(|col| col.kind == WriteColumnType::String)
    {
        rules.push("A text cell that starts with a double quote is a JSON string.");
    }
    if columns.iter().any(|col| col.path.contains('.')) {
        rules.push("Header a.b is field b in object a.");
    }
    if columns.iter().any(|col| col.nullable) {
        rules.push("path:type? accepts null.");
    }
    if columns
        .iter()
        .any(|col| col.prefix.is_some() || col.suffix.is_some())
    {
        rules.push("path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.");
    }
    if defaults > 0 {
        rules.push("path:type=v means a blank cell is v.");
    }
    if options.trim_trailing_tabs {
        rules.push("With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.");
    }
    if options.short_booleans {
        rules
            .push("With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.");
    }
    Ok(rules.join(" "))
}

/// Format one canonical row without its terminating LF.
pub fn format_log_row(
    columns: &[LogColumn],
    record: &JsonValue,
    options: Option<&LogOptions>,
) -> Result<String, LogError> {
    let schema = prepare(columns, options.copied().unwrap_or_default())?;
    write_json_row(record, &schema)
}

/// Yield the header before opening the source, then one LF-terminated row at a time.
/// A schema or record error ends the stream.
pub fn encode_rows_stream<'a, I>(
    columns: &'a [LogColumn],
    rows: I,
    options: Option<&LogOptions>,
) -> impl Iterator<Item = Result<String, LogError>> + 'a
where
    I: IntoIterator + 'a,
    I::Item: Borrow<JsonValue>,
{
    let mut schema = None;
    let mut source = Some(rows);
    let mut iter = None;
    let mut failed = false;
    let options = options.copied().unwrap_or_default();
    std::iter::from_fn(move || {
        if failed {
            return None;
        }
        let result = if let Some(schema) = &schema {
            let iter =
                iter.get_or_insert_with(|| source.take().expect("unopened source").into_iter());
            let record = iter.next()?;
            write_json_row(record.borrow(), schema).map(|mut row| {
                row.push('\n');
                row
            })
        } else {
            prepare(columns, options).map(|prepared| {
                let header = header_line(&prepared);
                schema = Some(prepared);
                header
            })
        };
        failed = result.is_err();
        Some(result)
    })
}
