use crate::entry_syntax::{is_bare, is_number_like, quoted_end, set_unique, MAX_JSON_DEPTH};
use crate::error::Error;
use crate::json::{
    parse_json_at_depth, parse_json_string_literal, write_json_string, write_json_value,
};
use crate::value::{JsonObject, JsonString, JsonValue};

fn stops_word(byte: u8) -> bool {
    matches!(byte, b',' | b':' | b'{' | b'}' | b'[' | b']' | b'"' | b'\\')
}

fn write_word(value: &JsonString, out: &mut String) {
    if let Some(word) = value
        .as_str()
        .filter(|word| is_bare(word) && !word.bytes().any(stops_word))
    {
        out.push_str(word);
    } else {
        write_json_string(value, out);
    }
}

fn write_inline(value: &JsonValue, out: &mut String) {
    match value {
        JsonValue::String(word) => write_word(word, out),
        JsonValue::Array(items) => {
            out.push('[');
            for (index, item) in items.iter().enumerate() {
                if index > 0 {
                    out.push(',');
                }
                write_inline(item, out);
            }
            out.push(']');
        }
        JsonValue::Object(object) => {
            out.push('{');
            for (index, (key, value)) in object.ordered_entries().into_iter().enumerate() {
                if index > 0 {
                    out.push(',');
                }
                write_word(key, out);
                out.push(':');
                write_inline(value, out);
            }
            out.push('}');
        }
        _ => write_json_value(value, out),
    }
}

pub(crate) fn inline_text(value: &JsonValue) -> String {
    let mut out = String::new();
    write_inline(value, &mut out);
    out
}

fn invalid() -> Error {
    Error::syntax("Invalid inline value.")
}

struct InlineReader<'a> {
    rest: &'a str,
    bare_words: bool,
}

impl<'a> InlineReader<'a> {
    fn consume(&mut self, ch: char) -> bool {
        if let Some(rest) = self.rest.strip_prefix(ch) {
            self.rest = rest;
            true
        } else {
            false
        }
    }

    fn expect(&mut self, ch: char) -> Result<(), Error> {
        self.consume(ch).then_some(()).ok_or_else(invalid)
    }

    fn quoted(&mut self) -> Result<JsonString, Error> {
        let end = quoted_end(self.rest, 0).ok_or_else(invalid)?;
        let value = parse_json_string_literal(&self.rest[..end], false)?;
        self.rest = &self.rest[end..];
        Ok(value)
    }

    fn token(&mut self) -> &'a str {
        let end = self
            .rest
            .bytes()
            .position(stops_word)
            .unwrap_or(self.rest.len());
        let (token, rest) = self.rest.split_at(end);
        self.rest = rest;
        token
    }

    fn word(&mut self, token: &str) -> Result<JsonString, Error> {
        if !is_bare(token) {
            return Err(invalid());
        }
        self.bare_words = true;
        Ok(JsonString::from(token))
    }

    fn value(&mut self, depth: usize) -> Result<JsonValue, Error> {
        if depth > MAX_JSON_DEPTH {
            return Err(Error::depth_limit());
        }
        match self.rest.as_bytes().first() {
            Some(b'{') => self.object(depth),
            Some(b'[') => self.array(depth),
            Some(b'"') => self.quoted().map(JsonValue::String),
            _ => {
                let token = self.token();
                match token {
                    "true" => Ok(JsonValue::Bool(true)),
                    "false" => Ok(JsonValue::Bool(false)),
                    "null" => Ok(JsonValue::Null),
                    // The JSON parser enforces the stricter JSON number grammar.
                    _ if is_number_like(token) => parse_json_at_depth(token, depth),
                    _ => self.word(token).map(JsonValue::String),
                }
            }
        }
    }

    fn object(&mut self, depth: usize) -> Result<JsonValue, Error> {
        self.expect('{')?;
        let mut object = JsonObject::new();
        if !self.consume('}') {
            loop {
                let key = if self.rest.starts_with('"') {
                    self.quoted()?
                } else {
                    let token = self.token();
                    self.word(token)?
                };
                self.expect(':')?;
                set_unique(&mut object, key, self.value(depth + 1)?)?;
                if self.consume('}') {
                    break;
                }
                self.expect(',')?;
            }
        }
        Ok(JsonValue::Object(object))
    }

    fn array(&mut self, depth: usize) -> Result<JsonValue, Error> {
        self.expect('[')?;
        let mut items = Vec::new();
        if !self.consume(']') {
            loop {
                items.push(self.value(depth + 1)?);
                if self.consume(']') {
                    break;
                }
                self.expect(',')?;
            }
        }
        Ok(JsonValue::Array(items))
    }
}

pub(crate) fn read_inline(text: &str, depth: usize) -> Result<(JsonValue, bool), Error> {
    let mut reader = InlineReader {
        rest: text,
        bare_words: false,
    };
    let value = reader.value(depth)?;
    if !reader.rest.is_empty() {
        return Err(invalid());
    }
    Ok((value, reader.bare_words))
}
