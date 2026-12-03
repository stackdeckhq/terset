use std::cmp::Ordering;
use std::collections::HashMap;
use std::fmt;
use std::hash::{Hash, Hasher};

/// A JSON string that preserves valid UTF-8 with zero overhead and can also
/// losslessly represent lone UTF-16 surrogate code units (`\uD800`..`\uDFFF`)
/// using WTF-8 encoding for full ECMAScript JSON conformance.
#[derive(Clone)]
pub struct JsonString {
    repr: StringRepr,
}

#[derive(Clone)]
enum StringRepr {
    Utf8(String),
    /// Valid WTF-8 bytes containing at least one encoded lone surrogate
    /// (`0xED 0xA0..=0xBF 0x80..=0xBF`).
    Wtf8(Vec<u8>),
}

impl JsonString {
    /// Creates an empty `JsonString`.
    pub fn new() -> Self {
        Self {
            repr: StringRepr::Utf8(String::new()),
        }
    }

    /// Creates a `JsonString` from valid UTF-8.
    pub fn from_utf8(s: String) -> Self {
        Self {
            repr: StringRepr::Utf8(s),
        }
    }

    /// Creates a `JsonString` from WTF-8 bytes (converting to `Utf8` if valid UTF-8).
    pub(crate) fn from_wtf8(bytes: Vec<u8>) -> Self {
        match String::from_utf8(bytes) {
            Ok(s) => Self {
                repr: StringRepr::Utf8(s),
            },
            Err(e) => Self {
                repr: StringRepr::Wtf8(e.into_bytes()),
            },
        }
    }

    /// Returns the string as `&str` if it contains no lone UTF-16 surrogates.
    #[inline]
    pub fn as_str(&self) -> Option<&str> {
        match &self.repr {
            StringRepr::Utf8(s) => Some(s.as_str()),
            StringRepr::Wtf8(_) => None,
        }
    }

    /// Returns the underlying UTF-8 or WTF-8 byte slice.
    ///
    /// Note: The byte length matches JavaScript `TextEncoder` UTF-8 byte length
    /// because each lone surrogate occupies 3 bytes in both WTF-8 and UTF-8 replacement.
    #[inline]
    pub fn as_bytes(&self) -> &[u8] {
        match &self.repr {
            StringRepr::Utf8(s) => s.as_bytes(),
            StringRepr::Wtf8(b) => b.as_slice(),
        }
    }

    /// Returns the UTF-8 / WTF-8 byte length.
    #[inline]
    pub fn len(&self) -> usize {
        self.as_bytes().len()
    }

    /// Returns `true` if the string has zero length.
    #[inline]
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Returns `true` if the string contains any lone UTF-16 surrogate code units.
    #[inline]
    pub fn has_lone_surrogates(&self) -> bool {
        matches!(self.repr, StringRepr::Wtf8(_))
    }

    /// Converts to a UTF-8 `String`, replacing any lone surrogates with U+FFFD.
    pub fn to_string_lossy(&self) -> String {
        match &self.repr {
            StringRepr::Utf8(s) => s.clone(),
            StringRepr::Wtf8(b) => String::from_utf8_lossy(b).into_owned(),
        }
    }
}

impl Default for JsonString {
    fn default() -> Self {
        Self::new()
    }
}

impl PartialEq for JsonString {
    #[inline]
    fn eq(&self, other: &Self) -> bool {
        self.as_bytes() == other.as_bytes()
    }
}

impl Eq for JsonString {}

impl Hash for JsonString {
    #[inline]
    fn hash<H: Hasher>(&self, state: &mut H) {
        self.as_bytes().hash(state);
    }
}

impl PartialOrd for JsonString {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for JsonString {
    fn cmp(&self, other: &Self) -> Ordering {
        self.as_bytes().cmp(other.as_bytes())
    }
}

impl PartialEq<str> for JsonString {
    #[inline]
    fn eq(&self, other: &str) -> bool {
        self.as_str() == Some(other)
    }
}

impl PartialEq<&str> for JsonString {
    #[inline]
    fn eq(&self, other: &&str) -> bool {
        self.as_str() == Some(*other)
    }
}

impl PartialEq<String> for JsonString {
    #[inline]
    fn eq(&self, other: &String) -> bool {
        self.as_str() == Some(other.as_str())
    }
}

impl From<String> for JsonString {
    #[inline]
    fn from(s: String) -> Self {
        Self::from_utf8(s)
    }
}

impl From<&str> for JsonString {
    #[inline]
    fn from(s: &str) -> Self {
        Self::from_utf8(s.to_owned())
    }
}

impl fmt::Debug for JsonString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match &self.repr {
            StringRepr::Utf8(s) => fmt::Debug::fmt(s, f),
            StringRepr::Wtf8(_) => {
                let mut out = String::new();
                crate::json::write_json_string(self, &mut out);
                f.write_str(&out)
            }
        }
    }
}

impl fmt::Display for JsonString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match &self.repr {
            StringRepr::Utf8(s) => f.write_str(s),
            StringRepr::Wtf8(b) => f.write_str(&String::from_utf8_lossy(b)),
        }
    }
}

/// Parse a canonical JavaScript array-index key (`0`..=`4294967294` with no leading zero).
#[inline]
pub(crate) fn parse_array_index(key: &JsonString) -> Option<u32> {
    let s = key.as_str()?;
    let bytes = s.as_bytes();
    if bytes.is_empty() || bytes.len() > 10 {
        return None;
    }
    if bytes.len() > 1 && bytes[0] == b'0' {
        return None;
    }
    let mut val: u64 = 0;
    for &b in bytes {
        if !b.is_ascii_digit() {
            return None;
        }
        val = val * 10 + (b - b'0') as u64;
    }
    if val < 4_294_967_295 {
        Some(val as u32)
    } else {
        None
    }
}

const INDEX_THRESHOLD: usize = 16;

/// An insertion-order-preserving JSON object.
///
/// Preserves exact key insertion order and provides ECMAScript own-key ordering
/// (canonical array indices `0..=4294967294` first in ascending numeric order,
/// followed by all other keys in insertion order).
#[derive(Clone, Default)]
pub struct JsonObject {
    entries: Vec<(JsonString, JsonValue)>,
    index: Option<HashMap<JsonString, usize>>,
}

impl JsonObject {
    /// Creates an empty `JsonObject`.
    pub fn new() -> Self {
        Self::default()
    }

    /// Creates an empty `JsonObject` with the specified capacity.
    pub fn with_capacity(cap: usize) -> Self {
        Self {
            entries: Vec::with_capacity(cap),
            index: if cap >= INDEX_THRESHOLD {
                Some(HashMap::with_capacity(cap))
            } else {
                None
            },
        }
    }

    /// Returns the number of entries in this object.
    #[inline]
    pub fn len(&self) -> usize {
        self.entries.len()
    }

    /// Returns `true` if this object has no entries.
    #[inline]
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    fn ensure_index(&mut self) {
        if self.index.is_none() && self.entries.len() >= INDEX_THRESHOLD {
            let mut map = HashMap::with_capacity(self.entries.len() * 2);
            for (i, (k, _)) in self.entries.iter().enumerate() {
                map.insert(k.clone(), i);
            }
            self.index = Some(map);
        }
    }

    fn find_index(&self, key: &JsonString) -> Option<usize> {
        if let Some(ref map) = self.index {
            map.get(key).copied()
        } else {
            self.entries.iter().position(|(k, _)| k == key)
        }
    }

    fn find_index_str(&self, key: &str) -> Option<usize> {
        if let Some(ref map) = self.index {
            // Avoid allocation when possible: check via temporary JsonString only if indexed.
            let k = JsonString::from(key);
            map.get(&k).copied()
        } else {
            self.entries.iter().position(|(k, _)| k == key)
        }
    }

    /// Inserts a key-value pair. If the key already exists, updates its value in place
    /// and returns the previous value.
    pub fn insert(
        &mut self,
        key: impl Into<JsonString>,
        value: impl Into<JsonValue>,
    ) -> Option<JsonValue> {
        let key = key.into();
        let value = value.into();
        if let Some(idx) = self.find_index(&key) {
            let old = std::mem::replace(&mut self.entries[idx].1, value);
            return Some(old);
        }
        let idx = self.entries.len();
        self.entries.push((key.clone(), value));
        if let Some(ref mut map) = self.index {
            map.insert(key, idx);
        } else {
            self.ensure_index();
        }
        None
    }

    /// Inserts a key-value pair without checking for duplicates (caller guarantees uniqueness).
    pub(crate) fn push_unique(&mut self, key: JsonString, value: JsonValue) {
        let idx = self.entries.len();
        self.entries.push((key.clone(), value));
        if let Some(ref mut map) = self.index {
            map.insert(key, idx);
        } else {
            self.ensure_index();
        }
    }

    /// Returns `true` if the object contains the given key.
    #[inline]
    pub fn contains_key(&self, key: &str) -> bool {
        self.find_index_str(key).is_some()
    }

    /// Returns `true` if the object contains the given `JsonString` key.
    #[inline]
    pub fn contains_json_key(&self, key: &JsonString) -> bool {
        self.find_index(key).is_some()
    }

    /// Gets a reference to the value for a `&str` key.
    #[inline]
    pub fn get(&self, key: &str) -> Option<&JsonValue> {
        self.find_index_str(key).map(|i| &self.entries[i].1)
    }

    /// Gets a mutable reference to the value for a `&str` key.
    #[inline]
    pub fn get_mut(&mut self, key: &str) -> Option<&mut JsonValue> {
        let idx = self.find_index_str(key)?;
        Some(&mut self.entries[idx].1)
    }

    /// Gets a reference to the value for a `JsonString` key.
    #[inline]
    pub fn get_json(&self, key: &JsonString) -> Option<&JsonValue> {
        self.find_index(key).map(|i| &self.entries[i].1)
    }

    /// Gets a mutable reference to the value for a `JsonString` key.
    #[inline]
    pub fn get_json_mut(&mut self, key: &JsonString) -> Option<&mut JsonValue> {
        let idx = self.find_index(key)?;
        Some(&mut self.entries[idx].1)
    }

    /// Iterates over `(key, value)` pairs in raw insertion order.
    #[inline]
    pub fn iter(&self) -> std::slice::Iter<'_, (JsonString, JsonValue)> {
        self.entries.iter()
    }

    /// Returns `(key, value)` pairs in canonical ECMAScript own-key order
    /// (array indices `0..=4294967294` first in ascending numeric order,
    /// then remaining keys in insertion order).
    pub fn ordered_entries(&self) -> Vec<(&JsonString, &JsonValue)> {
        let mut has_array_index = false;
        for (k, _) in &self.entries {
            if parse_array_index(k).is_some() {
                has_array_index = true;
                break;
            }
        }
        if !has_array_index {
            return self.entries.iter().map(|(k, v)| (k, v)).collect();
        }
        let mut indices: Vec<(u32, usize)> = Vec::new();
        let mut rest: Vec<usize> = Vec::with_capacity(self.entries.len());
        for (i, (k, _)) in self.entries.iter().enumerate() {
            if let Some(n) = parse_array_index(k) {
                indices.push((n, i));
            } else {
                rest.push(i);
            }
        }
        indices.sort_unstable_by_key(|&(n, _)| n);
        let mut out = Vec::with_capacity(self.entries.len());
        for (_, i) in indices {
            let (k, v) = &self.entries[i];
            out.push((k, v));
        }
        for i in rest {
            let (k, v) = &self.entries[i];
            out.push((k, v));
        }
        out
    }

    /// Returns keys in canonical ECMAScript own-key order.
    pub fn ordered_keys(&self) -> Vec<&JsonString> {
        self.ordered_entries().into_iter().map(|(k, _)| k).collect()
    }

    /// Normalizes this object's internal entry order to canonical ECMAScript own-key order in place.
    pub fn normalize_key_order(&mut self) {
        let mut has_array_index = false;
        for (k, _) in &self.entries {
            if parse_array_index(k).is_some() {
                has_array_index = true;
                break;
            }
        }
        if !has_array_index {
            return;
        }
        let mut indices: Vec<(u32, usize)> = Vec::new();
        let mut rest: Vec<usize> = Vec::with_capacity(self.entries.len());
        for (i, (k, _)) in self.entries.iter().enumerate() {
            if let Some(n) = parse_array_index(k) {
                indices.push((n, i));
            } else {
                rest.push(i);
            }
        }
        indices.sort_unstable_by_key(|&(n, _)| n);
        let mut old: Vec<Option<(JsonString, JsonValue)>> =
            self.entries.drain(..).map(Some).collect();
        for (_, i) in indices {
            self.entries.push(old[i].take().unwrap());
        }
        for i in rest {
            self.entries.push(old[i].take().unwrap());
        }
        if let Some(ref mut map) = self.index {
            map.clear();
            for (i, (k, _)) in self.entries.iter().enumerate() {
                map.insert(k.clone(), i);
            }
        }
    }
}

impl PartialEq for JsonObject {
    fn eq(&self, other: &Self) -> bool {
        if self.entries.len() != other.entries.len() {
            return false;
        }
        let a = self.ordered_entries();
        let b = other.ordered_entries();
        a.iter()
            .zip(b.iter())
            .all(|((ka, va), (kb, vb))| ka == kb && va == vb)
    }
}

impl fmt::Debug for JsonObject {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_map()
            .entries(self.entries.iter().map(|(k, v)| (k, v)))
            .finish()
    }
}

impl FromIterator<(JsonString, JsonValue)> for JsonObject {
    fn from_iter<T: IntoIterator<Item = (JsonString, JsonValue)>>(iter: T) -> Self {
        let mut obj = JsonObject::new();
        for (k, v) in iter {
            obj.insert(k, v);
        }
        obj
    }
}

impl<'a> IntoIterator for &'a JsonObject {
    type Item = &'a (JsonString, JsonValue);
    type IntoIter = std::slice::Iter<'a, (JsonString, JsonValue)>;

    fn into_iter(self) -> Self::IntoIter {
        self.entries.iter()
    }
}

impl IntoIterator for JsonObject {
    type Item = (JsonString, JsonValue);
    type IntoIter = std::vec::IntoIter<(JsonString, JsonValue)>;

    fn into_iter(self) -> Self::IntoIter {
        self.entries.into_iter()
    }
}

/// A zero-dependency JSON value preserving exact object key order and IEEE-754
/// binary64 number semantics.
#[derive(Clone, Debug)]
pub enum JsonValue {
    /// JSON `null`.
    Null,
    /// JSON boolean (`true` or `false`).
    Bool(bool),
    /// JSON finite IEEE-754 binary64 number (non-negative zero).
    Number(f64),
    /// JSON string (UTF-8, or WTF-8 when containing lone UTF-16 surrogates).
    String(JsonString),
    /// JSON array.
    Array(Vec<JsonValue>),
    /// Insertion-ordered JSON object.
    Object(JsonObject),
}

impl JsonValue {
    /// Returns `true` if this value is `JsonValue::Null`.
    #[inline]
    pub fn is_null(&self) -> bool {
        matches!(self, Self::Null)
    }

    /// Returns the boolean value if this is `JsonValue::Bool`.
    #[inline]
    pub fn as_bool(&self) -> Option<bool> {
        match self {
            Self::Bool(b) => Some(*b),
            _ => None,
        }
    }

    /// Returns the numeric value if this is `JsonValue::Number`.
    #[inline]
    pub fn as_f64(&self) -> Option<f64> {
        match self {
            Self::Number(n) => Some(*n),
            _ => None,
        }
    }

    /// Returns the string slice if this is `JsonValue::String` with valid UTF-8.
    #[inline]
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Self::String(s) => s.as_str(),
            _ => None,
        }
    }

    /// Returns the `JsonString` if this is `JsonValue::String`.
    #[inline]
    pub fn as_json_string(&self) -> Option<&JsonString> {
        match self {
            Self::String(s) => Some(s),
            _ => None,
        }
    }

    /// Returns the slice of elements if this is `JsonValue::Array`.
    #[inline]
    pub fn as_array(&self) -> Option<&[JsonValue]> {
        match self {
            Self::Array(a) => Some(a.as_slice()),
            _ => None,
        }
    }

    /// Returns the mutable `Vec` if this is `JsonValue::Array`.
    #[inline]
    pub fn as_array_mut(&mut self) -> Option<&mut Vec<JsonValue>> {
        match self {
            Self::Array(a) => Some(a),
            _ => None,
        }
    }

    /// Returns the `JsonObject` if this is `JsonValue::Object`.
    #[inline]
    pub fn as_object(&self) -> Option<&JsonObject> {
        match self {
            Self::Object(o) => Some(o),
            _ => None,
        }
    }

    /// Returns the mutable `JsonObject` if this is `JsonValue::Object`.
    #[inline]
    pub fn as_object_mut(&mut self) -> Option<&mut JsonObject> {
        match self {
            Self::Object(o) => Some(o),
            _ => None,
        }
    }

    /// Parses a JSON string into a `JsonValue` with full ECMAScript key order and surrogate preservation.
    pub fn parse_json(text: &str) -> Result<Self, crate::Error> {
        crate::json::parse_json(text)
    }

    /// Serializes this value to canonical compact JSON matching ECMAScript `JSON.stringify`.
    pub fn to_compact_json(&self) -> String {
        crate::json::stringify_json(self)
    }
}

impl PartialEq for JsonValue {
    fn eq(&self, other: &Self) -> bool {
        match (self, other) {
            (Self::Null, Self::Null) => true,
            (Self::Bool(a), Self::Bool(b)) => a == b,
            (Self::Number(a), Self::Number(b)) => {
                // Distinguish -0.0 from 0.0 if ever present, otherwise standard equality.
                if *a == 0.0 && *b == 0.0 {
                    a.is_sign_negative() == b.is_sign_negative()
                } else {
                    a == b
                }
            }
            (Self::String(a), Self::String(b)) => a == b,
            (Self::Array(a), Self::Array(b)) => a == b,
            (Self::Object(a), Self::Object(b)) => a == b,
            _ => false,
        }
    }
}

impl From<bool> for JsonValue {
    fn from(b: bool) -> Self {
        Self::Bool(b)
    }
}

impl From<f64> for JsonValue {
    fn from(n: f64) -> Self {
        Self::Number(n)
    }
}

impl From<i64> for JsonValue {
    fn from(n: i64) -> Self {
        Self::Number(n as f64)
    }
}

impl From<i32> for JsonValue {
    fn from(n: i32) -> Self {
        Self::Number(f64::from(n))
    }
}

impl From<u32> for JsonValue {
    fn from(n: u32) -> Self {
        Self::Number(f64::from(n))
    }
}

impl From<usize> for JsonValue {
    fn from(n: usize) -> Self {
        Self::Number(n as f64)
    }
}

impl From<&str> for JsonValue {
    fn from(s: &str) -> Self {
        Self::String(JsonString::from(s))
    }
}

impl From<String> for JsonValue {
    fn from(s: String) -> Self {
        Self::String(JsonString::from(s))
    }
}

impl From<JsonString> for JsonValue {
    fn from(s: JsonString) -> Self {
        Self::String(s)
    }
}

impl From<Vec<JsonValue>> for JsonValue {
    fn from(a: Vec<JsonValue>) -> Self {
        Self::Array(a)
    }
}

impl From<JsonObject> for JsonValue {
    fn from(o: JsonObject) -> Self {
        Self::Object(o)
    }
}
