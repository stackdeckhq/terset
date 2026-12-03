use std::collections::{HashSet, VecDeque};

use crate::entry_syntax::{is_edge_whitespace, is_simple_segment, set_path};
use crate::error::Error;
use crate::json::{format_js_number, parse_json_string_literal, stringify_json_str};
use crate::value::{JsonObject, JsonString, JsonValue};

const END_LINE: &str = "END_ROWS";
const COMPACT_END_LINE: &str = "---";

/// Column data type for the Terset write profile.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WriteColumnType {
    /// Text column.
    String,
    /// Finite IEEE-754 binary64 number column.
    Number,
    /// Boolean column (`true`/`false`, or `1`/`0` with `short_booleans`).
    Boolean,
}

impl WriteColumnType {
    fn word(self, compact: bool) -> &'static str {
        match (self, compact) {
            (Self::String, false) => "text",
            (Self::Number, false) => "number",
            (Self::Boolean, false) => "true or false",
            (Self::String, true) => "str",
            (Self::Number, true) => "num",
            (Self::Boolean, true) => "1/0",
        }
    }
}

/// Default value for a write-profile column when a cell is left blank.
#[derive(Debug, Clone, PartialEq)]
pub enum WriteDefault {
    /// Default string value.
    String(String),
    /// Default finite number value (must not be `-0.0`).
    Number(f64),
    /// Default boolean value.
    Boolean(bool),
}

impl WriteDefault {
    fn display_for_prompt(&self) -> String {
        match self {
            Self::String(s) => s.clone(),
            Self::Number(n) => format_js_number(*n),
            Self::Boolean(b) => if *b { "true" } else { "false" }.to_owned(),
        }
    }

    fn to_json_value(&self) -> JsonValue {
        match self {
            Self::String(s) => JsonValue::String(JsonString::from(s.as_str())),
            Self::Number(n) => JsonValue::Number(*n),
            Self::Boolean(b) => JsonValue::Bool(*b),
        }
    }
}

/// Column specification for [`write_prompt`], [`read_rows`], and [`iter_rows`].
#[derive(Debug, Clone, PartialEq)]
pub struct WriteColumn {
    /// One-segment (`"label"`) or two-segment (`"address.city"`) column path.
    pub path: String,
    /// Column data type.
    pub kind: WriteColumnType,
    /// Optional default value applied when the cell is blank.
    pub default: Option<WriteDefault>,
    /// Optional constant prefix prepended to decoded string cells.
    pub prefix: Option<String>,
    /// Optional constant suffix appended to decoded string cells.
    pub suffix: Option<String>,
    /// Allow literal `null` values in this column.
    pub nullable: bool,
}

impl WriteColumn {
    /// Creates a basic write-profile column with path and type.
    pub fn new(path: impl Into<String>, kind: WriteColumnType) -> Self {
        Self {
            path: path.into(),
            kind,
            default: None,
            prefix: None,
            suffix: None,
            nullable: false,
        }
    }

    /// Sets a default value for blank cells.
    pub fn with_default(mut self, default: WriteDefault) -> Self {
        self.default = Some(default);
        self
    }

    /// Sets a constant prefix prepended to decoded string values.
    pub fn with_prefix(mut self, prefix: impl Into<String>) -> Self {
        self.prefix = Some(prefix.into());
        self
    }

    /// Sets a constant suffix appended to decoded string values.
    pub fn with_suffix(mut self, suffix: impl Into<String>) -> Self {
        self.suffix = Some(suffix.into());
        self
    }

    /// Marks the column as nullable (`null` literal accepted).
    pub fn with_nullable(mut self, nullable: bool) -> Self {
        self.nullable = nullable;
        self
    }
}

/// Options for write-profile v1 and v2 ([`write_prompt`], [`read_rows`], [`iter_rows`]).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct WriteOptions {
    /// Compact mode: trims trailing tabs, uses `1`/`0` booleans, shorter prompt, and `---` end marker.
    pub compact: bool,
    /// Allow omitting trailing empty tabs on each row (defaults to `compact`).
    pub trim_trailing_tabs: Option<bool>,
    /// Accept `1`/`0` in addition to `true`/`false` for boolean columns (defaults to `compact`).
    pub short_booleans: Option<bool>,
    /// Custom end-of-rows marker line (defaults to `"END_ROWS"`, or `"---"` in compact mode).
    pub end_line: Option<String>,
}

impl WriteOptions {
    /// Returns options configured for Write Profile v2 compact mode.
    pub fn compact() -> Self {
        Self {
            compact: true,
            ..Self::default()
        }
    }
}

#[derive(Debug, Clone)]
struct ResolvedOptions {
    compact: bool,
    trim_trailing_tabs: bool,
    short_booleans: bool,
    end_line: String,
}

#[derive(Debug, Clone)]
struct ParsedColumn {
    path: String,
    kind: WriteColumnType,
    segments: Vec<JsonString>,
    default: Option<WriteDefault>,
    prefix: Option<String>,
    suffix: Option<String>,
    nullable: bool,
}

fn resolve_options(options: Option<&WriteOptions>) -> Result<ResolvedOptions, Error> {
    let Some(opts) = options else {
        return Ok(ResolvedOptions {
            compact: false,
            trim_trailing_tabs: false,
            short_booleans: false,
            end_line: END_LINE.to_owned(),
        });
    };
    let compact = opts.compact;
    let end_line = opts
        .end_line
        .clone()
        .unwrap_or_else(|| if compact { COMPACT_END_LINE } else { END_LINE }.to_owned());
    if end_line.is_empty()
        || end_line.contains(['\t', '\r', '\n'])
        || end_line.trim_matches(is_edge_whitespace) != end_line
    {
        return Err(Error::invalid_column("Invalid write-profile endLine."));
    }
    Ok(ResolvedOptions {
        compact,
        trim_trailing_tabs: opts.trim_trailing_tabs.unwrap_or(compact),
        short_booleans: opts.short_booleans.unwrap_or(compact),
        end_line,
    })
}

fn read_columns(columns: &[WriteColumn]) -> Result<Vec<ParsedColumn>, Error> {
    if columns.is_empty() {
        return Err(Error::invalid_column(
            "Expected at least one write-profile column.",
        ));
    }
    let mut paths: HashSet<String> = HashSet::new();
    let mut parents: HashSet<String> = HashSet::new();
    let mut out = Vec::with_capacity(columns.len());

    for col in columns {
        let segs: Vec<&str> = col.path.split('.').collect();
        if segs.is_empty() || segs.len() > 2 || !segs.iter().all(|s| is_simple_segment(s)) {
            return Err(Error::invalid_column(format!(
                "Invalid column path {}.",
                stringify_json_str(&col.path)
            )));
        }
        let root = segs[0];
        let child = segs.get(1).copied();
        if paths.contains(&col.path) {
            return Err(Error::invalid_column(format!(
                "Duplicate column path {}.",
                col.path
            )));
        }
        if if child.is_none() {
            parents.contains(root)
        } else {
            paths.contains(root)
        } {
            return Err(Error::invalid_column(format!(
                "Column {} cannot be both a field and an object.",
                root
            )));
        }
        if let Some(ref def) = col.default {
            match (col.kind, def) {
                (WriteColumnType::String, WriteDefault::String(_))
                | (WriteColumnType::Boolean, WriteDefault::Boolean(_)) => {}
                (WriteColumnType::Number, WriteDefault::Number(n))
                    if n.is_finite() && !(*n == 0.0 && n.is_sign_negative()) => {}
                _ => {
                    return Err(Error::invalid_column(format!(
                        "Invalid default for column {}.",
                        col.path
                    )));
                }
            }
        }
        if (col.prefix.is_some() || col.suffix.is_some()) && col.kind != WriteColumnType::String {
            return Err(Error::invalid_column(format!(
                "Prefix/suffix only allowed on string column {}.",
                col.path
            )));
        }
        paths.insert(col.path.clone());
        if child.is_some() {
            parents.insert(root.to_owned());
        }
        out.push(ParsedColumn {
            path: col.path.clone(),
            kind: col.kind,
            segments: segs.into_iter().map(JsonString::from).collect(),
            default: col.default.clone(),
            prefix: col.prefix.clone(),
            suffix: col.suffix.clone(),
            nullable: col.nullable,
        });
    }
    Ok(out)
}

fn format_column_spec(col: &ParsedColumn, compact: bool) -> String {
    let type_word = col.kind.word(compact);
    let mut extras: Vec<String> = Vec::new();
    if col.prefix.is_some() || col.suffix.is_some() {
        extras.push(format!(
            "omit {}*{}",
            col.prefix.as_deref().unwrap_or(""),
            col.suffix.as_deref().unwrap_or("")
        ));
    }
    if let Some(ref def) = col.default {
        extras.push(format!("blank={}", def.display_for_prompt()));
    }
    if col.nullable {
        extras.push("nullable".to_owned());
    }
    if extras.is_empty() {
        format!("{} ({})", col.path, type_word)
    } else {
        format!("{} ({}; {})", col.path, type_word, extras.join(", "))
    }
}

/// Builds the model's instructions and tab-separated header for the supplied columns.
pub fn write_prompt(
    columns: &[WriteColumn],
    options: Option<&WriteOptions>,
) -> Result<String, Error> {
    let schema = read_columns(columns)?;
    let opts = resolve_options(options)?;
    let has_extras = schema
        .iter()
        .any(|c| c.default.is_some() || c.prefix.is_some() || c.suffix.is_some() || c.nullable);
    let header = schema
        .iter()
        .map(|c| c.path.as_str())
        .collect::<Vec<_>>()
        .join("\t");

    if opts.compact {
        let fields = schema
            .iter()
            .map(|c| format_column_spec(c, true))
            .collect::<Vec<_>>()
            .join(", ");
        let reserved = if schema.len() == 1 && schema[0].kind == WriteColumnType::String {
            format!(" Quote \"{}\" or fence lines.", opts.end_line)
        } else {
            String::new()
        };
        let trailing = if opts.trim_trailing_tabs {
            "Omit trailing tabs."
        } else {
            "Keep trailing tabs."
        };
        return Ok(format!(
            "Output TSV rows (no header), then {}. Fields: {}. Blank=absent (or default), \"\"=empty text, JSON-quote tabs/newlines/quotes. {}{}\n{}",
            opts.end_line, fields, trailing, reserved, header
        ));
    }

    let fields = schema
        .iter()
        .map(|c| format_column_spec(c, false))
        .collect::<Vec<_>>()
        .join(", ");
    let reserved = if schema.len() == 1 && schema[0].kind == WriteColumnType::String {
        format!(
            " Quote a one-column text value if it is {} or a fence line like ``` or ```tsv.",
            opts.end_line
        )
    } else {
        String::new()
    };
    let trailing = if opts.trim_trailing_tabs {
        "omit trailing tabs"
    } else {
        "keep trailing tabs"
    };
    let blank_note = if has_extras {
        "Leave absent or default cells blank"
    } else {
        "Leave absent cells blank"
    };
    Ok(format!(
        "Write the records in the order given. The fields in order are {}. A dotted name is a field inside an object.\n\n\
Write one tab-separated row per record using the columns below, without repeating the header, then write {} on its own line. \
{}, {}, and write \"\" for empty text. \
Write text that contains a tab, a line break or a double quote as a JSON string.{} Return only the answer.\n{}",
        fields, opts.end_line, blank_note, trailing, reserved, header
    ))
}

fn is_fence_line(line: &str) -> bool {
    let Some(rest) = line.strip_prefix("```") else {
        return false;
    };
    rest.bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

fn is_strict_json_number(s: &str) -> bool {
    let b = s.as_bytes();
    let len = b.len();
    if len == 0 {
        return false;
    }
    let mut i = 0;
    if b[i] == b'-' {
        i += 1;
        if i == len {
            return false;
        }
    }
    match b[i] {
        b'0' => i += 1,
        b'1'..=b'9' => {
            i += 1;
            while i < len && b[i].is_ascii_digit() {
                i += 1;
            }
        }
        _ => return false,
    }
    if i < len && b[i] == b'.' {
        i += 1;
        if i == len || !b[i].is_ascii_digit() {
            return false;
        }
        while i < len && b[i].is_ascii_digit() {
            i += 1;
        }
    }
    if i < len && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        if i < len && (b[i] == b'+' || b[i] == b'-') {
            i += 1;
        }
        if i == len || !b[i].is_ascii_digit() {
            return false;
        }
        while i < len && b[i].is_ascii_digit() {
            i += 1;
        }
    }
    i == len
}

fn is_unsigned_zero_spelling(s: &str) -> bool {
    let b = s.as_bytes();
    if b.first() != Some(&b'0') {
        return false;
    }
    let mut i = 1;
    if i < b.len() && b[i] == b'.' {
        i += 1;
        let start = i;
        while i < b.len() && b[i] == b'0' {
            i += 1;
        }
        if i == start {
            return false;
        }
    }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
            i += 1;
        }
        let start = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        if i == start {
            return false;
        }
    }
    i == b.len()
}

fn read_write_cell(
    cell: &str,
    col: &ParsedColumn,
    row: usize,
    opts: &ResolvedOptions,
) -> Result<JsonValue, Error> {
    let location = format!("Row {} column {}", row, col.path);
    if col.nullable && cell == "null" {
        return Ok(JsonValue::Null);
    }
    match col.kind {
        WriteColumnType::String => {
            let text = if !cell.starts_with('"') {
                JsonString::from(cell)
            } else {
                parse_json_string_literal(cell, true).map_err(|_| {
                    Error::write_profile(format!(
                        "{} must be a valid JSON string when it starts with a double quote.",
                        location
                    ))
                })?
            };
            if col.prefix.is_none() && col.suffix.is_none() {
                return Ok(JsonValue::String(text));
            }
            let pre = col.prefix.as_deref().unwrap_or("");
            let suf = col.suffix.as_deref().unwrap_or("");
            let mut out = Vec::with_capacity(pre.len() + text.len() + suf.len());
            out.extend_from_slice(pre.as_bytes());
            out.extend_from_slice(text.as_bytes());
            out.extend_from_slice(suf.as_bytes());
            Ok(JsonValue::String(JsonString::from_wtf8(out)))
        }
        WriteColumnType::Boolean => {
            if cell == "true" {
                return Ok(JsonValue::Bool(true));
            }
            if cell == "false" {
                return Ok(JsonValue::Bool(false));
            }
            if opts.short_booleans {
                if cell == "1" {
                    return Ok(JsonValue::Bool(true));
                }
                if cell == "0" {
                    return Ok(JsonValue::Bool(false));
                }
                return Err(Error::write_profile(format!(
                    "{} must be 1, 0, true or false.",
                    location
                )));
            }
            Err(Error::write_profile(format!(
                "{} must be true or false.",
                location
            )))
        }
        WriteColumnType::Number => {
            if is_strict_json_number(cell) {
                if let Ok(val) = cell.parse::<f64>() {
                    if val.is_finite() && (val != 0.0 || is_unsigned_zero_spelling(cell)) {
                        return Ok(JsonValue::Number(if val == 0.0 { 0.0 } else { val }));
                    }
                }
            }
            Err(Error::write_profile(format!(
                "{} must be a finite JSON number.",
                location
            )))
        }
    }
}

fn parse_row_line(
    line: &str,
    row: usize,
    schema: &[ParsedColumn],
    opts: &ResolvedOptions,
) -> Result<JsonObject, Error> {
    if is_fence_line(line) {
        return Err(Error::write_profile(format!(
            "Unexpected code fence on row {}.",
            row
        )));
    }
    let cells: Vec<&str> = if line.is_empty() && opts.trim_trailing_tabs {
        Vec::new()
    } else {
        line.split('\t').collect()
    };
    if opts.trim_trailing_tabs {
        if cells.len() > schema.len() {
            return Err(Error::write_profile(format!(
                "Row {} has {} cells, expected at most {}.",
                row,
                cells.len(),
                schema.len()
            )));
        }
    } else if cells.len() != schema.len() {
        return Err(Error::write_profile(format!(
            "Row {} has {} cells, expected {}.",
            row,
            cells.len(),
            schema.len()
        )));
    }

    let mut record = JsonObject::with_capacity(schema.len());
    for (idx, col) in schema.iter().enumerate() {
        let cell = cells.get(idx).copied().unwrap_or("");
        if !cell.is_empty() {
            let val = read_write_cell(cell, col, row, opts)?;
            set_path(&mut record, &col.segments, val)?;
        } else if let Some(ref def) = col.default {
            set_path(&mut record, &col.segments, def.to_json_value())?;
        }
    }
    Ok(record)
}

/// Reads all rows of a write-profile answer with the supplied columns and options.
pub fn read_rows(
    text: &str,
    columns: &[WriteColumn],
    options: Option<&WriteOptions>,
) -> Result<Vec<JsonObject>, Error> {
    let schema = read_columns(columns)?;
    let opts = resolve_options(options)?;

    // Reject bare CR.
    let bytes = text.as_bytes();
    for i in 0..bytes.len() {
        if bytes[i] == b'\r' && bytes.get(i + 1) != Some(&b'\n') {
            return Err(Error::write_profile("Expected LF or CRLF line endings."));
        }
    }

    let normalized = text.replace("\r\n", "\n");
    let mut lines: Vec<&str> = normalized.split('\n').collect();
    while lines.last().is_some_and(|l| l.is_empty()) {
        lines.pop();
    }

    if lines.first().is_some_and(|l| is_fence_line(l)) {
        let closing = lines[1..]
            .iter()
            .position(|&l| l == "```")
            .map(|p| p + 1)
            .ok_or_else(|| Error::write_profile("Missing closing code fence."))?;
        if closing != lines.len() - 1 {
            return Err(Error::write_profile(
                "Unexpected content after the closing code fence.",
            ));
        }
        lines = lines[1..closing].to_vec();
        while lines.last().is_some_and(|l| l.is_empty()) {
            lines.pop();
        }
    }

    let end = lines
        .iter()
        .position(|&l| l == opts.end_line)
        .ok_or_else(|| Error::write_profile(format!("Missing {} end line.", opts.end_line)))?;
    if end != lines.len() - 1 {
        return Err(Error::write_profile(format!(
            "Unexpected content after {}.",
            opts.end_line
        )));
    }
    lines.pop();

    let mut records = Vec::with_capacity(lines.len());
    for (i, &line) in lines.iter().enumerate() {
        records.push(parse_row_line(line, i + 1, &schema, &opts)?);
    }
    Ok(records)
}

/// Streaming iterator returned by [`iter_rows`].
pub struct RowStream<I> {
    chunks: I,
    schema: Vec<ParsedColumn>,
    opts: ResolvedOptions,
    buffer: String,
    pending: VecDeque<Result<JsonObject, Error>>,
    first_line: bool,
    fenced: bool,
    saw_end: bool,
    saw_close_fence: bool,
    row_index: usize,
    finished: bool,
    errored: bool,
}

impl<I> RowStream<I> {
    fn handle_line(&mut self, raw_line: &str) -> Result<Option<JsonObject>, Error> {
        let line = raw_line.strip_suffix('\r').unwrap_or(raw_line);
        if line.contains('\r') {
            return Err(Error::write_profile("Expected LF or CRLF line endings."));
        }
        if self.first_line {
            self.first_line = false;
            if is_fence_line(line) {
                self.fenced = true;
                return Ok(None);
            }
        }
        if self.saw_close_fence {
            if !line.is_empty() {
                return Err(Error::write_profile(
                    "Unexpected content after the closing code fence.",
                ));
            }
            return Ok(None);
        }
        if self.saw_end {
            if self.fenced && line == "```" {
                self.saw_close_fence = true;
                return Ok(None);
            }
            if !line.is_empty() {
                return Err(Error::write_profile(format!(
                    "Unexpected content after {}.",
                    self.opts.end_line
                )));
            }
            return Ok(None);
        }
        if line == self.opts.end_line {
            self.saw_end = true;
            return Ok(None);
        }
        self.row_index += 1;
        parse_row_line(line, self.row_index, &self.schema, &self.opts).map(Some)
    }
}

impl<I, S> Iterator for RowStream<I>
where
    I: Iterator<Item = S>,
    S: AsRef<str>,
{
    type Item = Result<JsonObject, Error>;

    fn next(&mut self) -> Option<Self::Item> {
        loop {
            if let Some(item) = self.pending.pop_front() {
                return Some(item);
            }
            if self.finished || self.errored {
                return None;
            }
            if let Some(chunk) = self.chunks.next() {
                self.buffer.push_str(chunk.as_ref());
                while let Some(nl) = self.buffer.find('\n') {
                    let line = self.buffer[..nl].to_owned();
                    self.buffer.drain(..=nl);
                    match self.handle_line(&line) {
                        Ok(Some(rec)) => self.pending.push_back(Ok(rec)),
                        Ok(None) => {}
                        Err(err) => {
                            self.errored = true;
                            self.pending.push_back(Err(err));
                            break;
                        }
                    }
                }
            } else {
                self.finished = true;
                if !self.buffer.is_empty() {
                    let rem = std::mem::take(&mut self.buffer);
                    if rem.contains('\r') {
                        self.errored = true;
                        return Some(Err(Error::write_profile(
                            "Expected LF or CRLF line endings.",
                        )));
                    }
                    match self.handle_line(&rem) {
                        Ok(Some(rec)) => self.pending.push_back(Ok(rec)),
                        Ok(None) => {}
                        Err(err) => {
                            self.errored = true;
                            return Some(Err(err));
                        }
                    }
                }
                if self.fenced && !self.saw_close_fence {
                    self.errored = true;
                    self.pending
                        .push_back(Err(Error::write_profile("Missing closing code fence.")));
                } else if !self.saw_end {
                    self.errored = true;
                    self.pending.push_back(Err(Error::write_profile(format!(
                        "Missing {} end line.",
                        self.opts.end_line
                    ))));
                }
            }
        }
    }
}

/// Incrementally parses write-profile rows from a streamed iterator of text chunks.
///
/// Yields each typed record as soon as its line completes, validating code fences
/// and the end marker identically to [`read_rows`].
pub fn iter_rows<I, S>(
    chunks: I,
    columns: &[WriteColumn],
    options: Option<&WriteOptions>,
) -> Result<RowStream<I::IntoIter>, Error>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let schema = read_columns(columns)?;
    let opts = resolve_options(options)?;
    Ok(RowStream {
        chunks: chunks.into_iter(),
        schema,
        opts,
        buffer: String::new(),
        pending: VecDeque::new(),
        first_line: true,
        fenced: false,
        saw_end: false,
        saw_close_fence: false,
        row_index: 0,
        finished: false,
        errored: false,
    })
}
