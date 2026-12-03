use crate::entry_syntax::MAX_JSON_DEPTH;
use crate::error::Error;
use crate::value::{JsonObject, JsonString, JsonValue};

/// Formats a finite IEEE-754 binary64 number using exact ECMAScript `Number.prototype.toString()` rules.
pub(crate) fn format_js_number(n: f64) -> String {
    if n == 0.0 {
        return "0".to_owned();
    }
    // Fast path for exact safe integers (-2^53 < n < 2^53).
    if n.fract() == 0.0 && n.abs() < 9_007_199_254_740_992.0 {
        return (n as i64).to_string();
    }
    let sign = if n < 0.0 { "-" } else { "" };
    let sci = format!("{:e}", n.abs());
    let (mantissa, exp_str) = sci.split_once('e').unwrap();
    let exp: i32 = exp_str.parse().unwrap();
    let mut digits = String::with_capacity(mantissa.len());
    for b in mantissa.bytes() {
        if b != b'.' {
            digits.push(b as char);
        }
    }
    while digits.ends_with('0') && digits.len() > 1 {
        digits.pop();
    }
    let decimal_pos = exp + 1;
    let mut out = String::with_capacity(digits.len() + 10);
    out.push_str(sign);
    if decimal_pos > 0 && decimal_pos <= 21 {
        let dp = decimal_pos as usize;
        if dp >= digits.len() {
            out.push_str(&digits);
            for _ in 0..(dp - digits.len()) {
                out.push('0');
            }
        } else {
            out.push_str(&digits[..dp]);
            out.push('.');
            out.push_str(&digits[dp..]);
        }
    } else if decimal_pos > -6 && decimal_pos <= 0 {
        out.push_str("0.");
        for _ in 0..(-decimal_pos) {
            out.push('0');
        }
        out.push_str(&digits);
    } else {
        out.push_str(&digits[..1]);
        if digits.len() > 1 {
            out.push('.');
            out.push_str(&digits[1..]);
        }
        out.push('e');
        if exp >= 0 {
            out.push('+');
            out.push_str(&exp.to_string());
        } else {
            out.push('-');
            out.push_str(&(-exp).to_string());
        }
    }
    out
}

/// Writes a `JsonString` as a compact JSON string matching ECMAScript `JSON.stringify`.
pub(crate) fn write_json_string(s: &JsonString, out: &mut String) {
    out.push('"');
    let bytes = s.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        let b = bytes[i];
        if b < 0x80 {
            match b {
                b'"' => out.push_str("\\\""),
                b'\\' => out.push_str("\\\\"),
                0x08 => out.push_str("\\b"),
                0x09 => out.push_str("\\t"),
                0x0a => out.push_str("\\n"),
                0x0c => out.push_str("\\f"),
                0x0d => out.push_str("\\r"),
                0x00..=0x1f => {
                    use std::fmt::Write;
                    let _ = write!(out, "\\u{:04x}", b);
                }
                _ => out.push(b as char),
            }
            i += 1;
        } else if b == 0xed && i + 2 < bytes.len() && bytes[i + 1] >= 0xa0 && bytes[i + 1] <= 0xbf {
            // WTF-8 encoded lone UTF-16 surrogate: 0xD800..=0xDFFF
            let b1 = bytes[i + 1] as u32;
            let b2 = bytes[i + 2] as u32;
            let code_unit = ((0xed & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
            use std::fmt::Write;
            let _ = write!(out, "\\u{:04x}", code_unit);
            i += 3;
        } else {
            // Valid multi-byte UTF-8 sequence.
            let width = if b & 0xe0 == 0xc0 {
                2
            } else if b & 0xf0 == 0xe0 {
                3
            } else {
                4
            };
            let slice = &bytes[i..i + width];
            // Safe because JsonString stores valid UTF-8 / WTF-8.
            let ch = std::str::from_utf8(slice).unwrap();
            out.push_str(ch);
            i += width;
        }
    }
    out.push('"');
}

/// Writes a `&str` as a compact JSON string matching ECMAScript `JSON.stringify`.
pub(crate) fn write_json_str(s: &str, out: &mut String) {
    out.push('"');
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\u{0008}' => out.push_str("\\b"),
            '\t' => out.push_str("\\t"),
            '\n' => out.push_str("\\n"),
            '\u{000C}' => out.push_str("\\f"),
            '\r' => out.push_str("\\r"),
            c if (c as u32) < 0x20 => {
                use std::fmt::Write;
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

pub(crate) fn stringify_json_str(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    write_json_str(s, &mut out);
    out
}

pub(crate) fn stringify_json_string(s: &JsonString) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    write_json_string(s, &mut out);
    out
}

/// Writes a `JsonValue` as compact JSON matching ECMAScript `JSON.stringify`.
pub(crate) fn write_json_value(value: &JsonValue, out: &mut String) {
    match value {
        JsonValue::Null => out.push_str("null"),
        JsonValue::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        JsonValue::Number(n) => out.push_str(&format_js_number(*n)),
        JsonValue::String(s) => write_json_string(s, out),
        JsonValue::Array(arr) => {
            out.push('[');
            for (i, item) in arr.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_json_value(item, out);
            }
            out.push(']');
        }
        JsonValue::Object(obj) => {
            out.push('{');
            for (i, (k, v)) in obj.ordered_entries().into_iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_json_string(k, out);
                out.push(':');
                write_json_value(v, out);
            }
            out.push('}');
        }
    }
}

/// Serializes a `JsonValue` to canonical compact JSON.
pub(crate) fn stringify_json(value: &JsonValue) -> String {
    let mut out = String::new();
    write_json_value(value, &mut out);
    out
}

struct JsonParser<'a> {
    bytes: &'a [u8],
    pos: usize,
}

impl<'a> JsonParser<'a> {
    fn new(text: &'a str) -> Self {
        Self {
            bytes: text.as_bytes(),
            pos: 0,
        }
    }

    fn skip_ws(&mut self) {
        while self.pos < self.bytes.len() {
            match self.bytes[self.pos] {
                b' ' | b'\t' | b'\n' | b'\r' => self.pos += 1,
                _ => break,
            }
        }
    }

    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.pos).copied()
    }

    fn parse_value(&mut self, depth: usize) -> Result<JsonValue, Error> {
        if depth > MAX_JSON_DEPTH {
            return Err(Error::depth_limit());
        }
        self.skip_ws();
        let b = self
            .peek()
            .ok_or_else(|| Error::syntax("Unexpected end of JSON input."))?;
        match b {
            b'n' => {
                if self.bytes[self.pos..].starts_with(b"null") {
                    self.pos += 4;
                    Ok(JsonValue::Null)
                } else {
                    Err(Error::syntax("Invalid JSON token."))
                }
            }
            b't' => {
                if self.bytes[self.pos..].starts_with(b"true") {
                    self.pos += 4;
                    Ok(JsonValue::Bool(true))
                } else {
                    Err(Error::syntax("Invalid JSON token."))
                }
            }
            b'f' => {
                if self.bytes[self.pos..].starts_with(b"false") {
                    self.pos += 5;
                    Ok(JsonValue::Bool(false))
                } else {
                    Err(Error::syntax("Invalid JSON token."))
                }
            }
            b'"' => Ok(JsonValue::String(self.parse_string()?)),
            b'[' => self.parse_array(depth),
            b'{' => self.parse_object(depth),
            b'-' | b'0'..=b'9' => Ok(JsonValue::Number(self.parse_number()?)),
            _ => Err(Error::syntax("Unexpected token in JSON.")),
        }
    }

    fn parse_hex4(&mut self) -> Result<u16, Error> {
        if self.pos + 4 > self.bytes.len() {
            return Err(Error::syntax("Invalid Unicode escape in JSON string."));
        }
        let mut val: u16 = 0;
        for _ in 0..4 {
            let b = self.bytes[self.pos];
            self.pos += 1;
            let digit = match b {
                b'0'..=b'9' => (b - b'0') as u16,
                b'a'..=b'f' => (b - b'a' + 10) as u16,
                b'A'..=b'F' => (b - b'A' + 10) as u16,
                _ => return Err(Error::syntax("Invalid hex digit in Unicode escape.")),
            };
            val = (val << 4) | digit;
        }
        Ok(val)
    }

    fn push_wtf8_surrogate(out: &mut Vec<u8>, unit: u16) {
        out.push(0xe0 | ((unit >> 12) as u8));
        out.push(0x80 | (((unit >> 6) & 0x3f) as u8));
        out.push(0x80 | ((unit & 0x3f) as u8));
    }

    fn parse_string(&mut self) -> Result<JsonString, Error> {
        if self.peek() != Some(b'"') {
            return Err(Error::syntax("Expected '\"'."));
        }
        self.pos += 1;
        let start = self.pos;
        // Fast path: scan for closing quote without escapes.
        while self.pos < self.bytes.len() {
            let b = self.bytes[self.pos];
            if b == b'"' {
                let s = std::str::from_utf8(&self.bytes[start..self.pos])
                    .map_err(|_| Error::syntax("Invalid UTF-8 in JSON string."))?;
                self.pos += 1;
                return Ok(JsonString::from(s));
            }
            if b == b'\\' || b < 0x20 {
                break;
            }
            self.pos += 1;
        }
        // Slow path: string contains escapes or control chars.
        let mut out: Vec<u8> = Vec::with_capacity(self.pos - start + 16);
        out.extend_from_slice(&self.bytes[start..self.pos]);
        let mut has_lone_surrogate = false;
        while self.pos < self.bytes.len() {
            let b = self.bytes[self.pos];
            if b == b'"' {
                self.pos += 1;
                return if has_lone_surrogate {
                    Ok(JsonString::from_wtf8(out))
                } else {
                    let s = String::from_utf8(out)
                        .map_err(|_| Error::syntax("Invalid UTF-8 in JSON string."))?;
                    Ok(JsonString::from_utf8(s))
                };
            }
            if b < 0x20 {
                return Err(Error::syntax("Unescaped control character in JSON string."));
            }
            if b == b'\\' {
                self.pos += 1;
                let esc = self
                    .peek()
                    .ok_or_else(|| Error::syntax("Unterminated escape in JSON string."))?;
                self.pos += 1;
                match esc {
                    b'"' => out.push(b'"'),
                    b'\\' => out.push(b'\\'),
                    b'/' => out.push(b'/'),
                    b'b' => out.push(0x08),
                    b'f' => out.push(0x0c),
                    b'n' => out.push(b'\n'),
                    b'r' => out.push(b'\r'),
                    b't' => out.push(b'\t'),
                    b'u' => {
                        let unit = self.parse_hex4()?;
                        if (0xd800..=0xdbff).contains(&unit) {
                            // High surrogate: check for immediately following low surrogate.
                            if self.pos + 2 <= self.bytes.len()
                                && self.bytes[self.pos] == b'\\'
                                && self.bytes[self.pos + 1] == b'u'
                            {
                                let saved = self.pos;
                                self.pos += 2;
                                let low = self.parse_hex4()?;
                                if (0xdc00..=0xdfff).contains(&low) {
                                    let cp = 0x10000
                                        + (((unit as u32) - 0xd800) << 10)
                                        + ((low as u32) - 0xdc00);
                                    let ch = char::from_u32(cp).unwrap();
                                    let mut buf = [0u8; 4];
                                    out.extend_from_slice(ch.encode_utf8(&mut buf).as_bytes());
                                    continue;
                                }
                                self.pos = saved;
                            }
                            has_lone_surrogate = true;
                            Self::push_wtf8_surrogate(&mut out, unit);
                        } else if (0xdc00..=0xdfff).contains(&unit) {
                            has_lone_surrogate = true;
                            Self::push_wtf8_surrogate(&mut out, unit);
                        } else {
                            let ch = char::from_u32(unit as u32).unwrap();
                            let mut buf = [0u8; 4];
                            out.extend_from_slice(ch.encode_utf8(&mut buf).as_bytes());
                        }
                    }
                    _ => return Err(Error::syntax("Invalid escape character in JSON string.")),
                }
            } else {
                out.push(b);
                self.pos += 1;
            }
        }
        Err(Error::syntax("Unterminated JSON string."))
    }

    fn parse_number(&mut self) -> Result<f64, Error> {
        let start = self.pos;
        if self.peek() == Some(b'-') {
            self.pos += 1;
        }
        match self.peek() {
            Some(b'0') => {
                self.pos += 1;
            }
            Some(b'1'..=b'9') => {
                self.pos += 1;
                while matches!(self.peek(), Some(b'0'..=b'9')) {
                    self.pos += 1;
                }
            }
            _ => return Err(Error::syntax("Invalid JSON number.")),
        }
        if self.peek() == Some(b'.') {
            self.pos += 1;
            if !matches!(self.peek(), Some(b'0'..=b'9')) {
                return Err(Error::syntax("Invalid JSON number fraction."));
            }
            while matches!(self.peek(), Some(b'0'..=b'9')) {
                self.pos += 1;
            }
        }
        if matches!(self.peek(), Some(b'e' | b'E')) {
            self.pos += 1;
            if matches!(self.peek(), Some(b'+' | b'-')) {
                self.pos += 1;
            }
            if !matches!(self.peek(), Some(b'0'..=b'9')) {
                return Err(Error::syntax("Invalid JSON number exponent."));
            }
            while matches!(self.peek(), Some(b'0'..=b'9')) {
                self.pos += 1;
            }
        }
        let s = std::str::from_utf8(&self.bytes[start..self.pos]).unwrap();
        let n: f64 = s
            .parse()
            .map_err(|_| Error::syntax("Invalid JSON number."))?;
        Ok(n)
    }

    fn parse_array(&mut self, depth: usize) -> Result<JsonValue, Error> {
        self.pos += 1; // '['
        let mut items = Vec::new();
        self.skip_ws();
        if self.peek() == Some(b']') {
            self.pos += 1;
            return Ok(JsonValue::Array(items));
        }
        loop {
            let item = self.parse_value(depth + 1)?;
            items.push(item);
            self.skip_ws();
            match self.peek() {
                Some(b',') => {
                    self.pos += 1;
                }
                Some(b']') => {
                    self.pos += 1;
                    return Ok(JsonValue::Array(items));
                }
                _ => return Err(Error::syntax("Expected ',' or ']' in JSON array.")),
            }
        }
    }

    fn parse_object(&mut self, depth: usize) -> Result<JsonValue, Error> {
        self.pos += 1; // '{'
        let mut obj = JsonObject::new();
        self.skip_ws();
        if self.peek() == Some(b'}') {
            self.pos += 1;
            return Ok(JsonValue::Object(obj));
        }
        loop {
            self.skip_ws();
            if self.peek() != Some(b'"') {
                return Err(Error::syntax("Expected string key in JSON object."));
            }
            let key = self.parse_string()?;
            self.skip_ws();
            if self.peek() != Some(b':') {
                return Err(Error::syntax("Expected ':' after JSON object key."));
            }
            self.pos += 1;
            let val = self.parse_value(depth + 1)?;
            obj.insert(key, val);
            self.skip_ws();
            match self.peek() {
                Some(b',') => {
                    self.pos += 1;
                }
                Some(b'}') => {
                    self.pos += 1;
                    return Ok(JsonValue::Object(obj));
                }
                _ => return Err(Error::syntax("Expected ',' or '}' in JSON object.")),
            }
        }
    }
}

/// Parses a JSON value from text starting at the given nesting depth.
pub(crate) fn parse_json_at_depth(text: &str, depth: usize) -> Result<JsonValue, Error> {
    let mut parser = JsonParser::new(text);
    let val = parser.parse_value(depth)?;
    parser.skip_ws();
    if parser.pos != parser.bytes.len() {
        return Err(Error::syntax("Unexpected trailing characters in JSON."));
    }
    Ok(val)
}

/// Parses a JSON value from text.
pub(crate) fn parse_json(text: &str) -> Result<JsonValue, Error> {
    parse_json_at_depth(text, 0)
}

/// Parses a single JSON string literal (must start with `"` and consume the entire text
/// except optional trailing ASCII spaces when `allow_trailing_spaces` is true).
pub(crate) fn parse_json_string_literal(
    text: &str,
    allow_trailing_spaces: bool,
) -> Result<JsonString, Error> {
    let mut parser = JsonParser::new(text);
    let s = parser.parse_string()?;
    if allow_trailing_spaces {
        while parser.peek() == Some(b' ') {
            parser.pos += 1;
        }
    }
    if parser.pos != parser.bytes.len() {
        return Err(Error::syntax(
            "Unexpected trailing characters after JSON string.",
        ));
    }
    Ok(s)
}
