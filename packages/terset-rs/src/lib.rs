//! Official Rust implementation of Terset (Format 1.7 default, reading 1.0 through 1.7).
//!
//! Terset is a compact text format for JSON records in LLM prompts. It has zero
//! runtime dependencies in its default configuration and an optional `serde` feature
//! for [`serde_json::Value`] and `serde::Serialize`/`serde::Deserialize` interoperability.
//!
//! # Quick start
//!
//! ```
//! use terset::{decode, encode, rules_for, JsonValue};
//!
//! let input = JsonValue::parse_json(
//!     r#"{"users":[{"id":"u1","name":"Ada","role":"admin"},{"id":"u2","name":"Ben","role":"ops"}]}"#,
//! )?;
//! let text = encode(&input)?;
//! let rules = rules_for(&text)?;
//! let roundtrip = decode(&text)?;
//!
//! assert_eq!(roundtrip, input);
//! assert!(rules.contains("Tables use tab-separated headers and rows."));
//! # Ok::<(), terset::Error>(())
//! ```
//!
//! # Write profile
//!
//! ```
//! use terset::{read_rows, write_prompt, WriteColumn, WriteColumnType};
//!
//! let cols = [
//!     WriteColumn::new("label", WriteColumnType::String),
//!     WriteColumn::new("qty", WriteColumnType::Number),
//! ];
//! let prompt = write_prompt(&cols, None)?;
//! assert!(prompt.ends_with("label\tqty"));
//!
//! let rows = read_rows("pear\t2\nplum\t5\nEND_ROWS", &cols, None)?;
//! assert_eq!(rows.len(), 2);
//! assert_eq!(rows[0].get("label").and_then(|v| v.as_str()), Some("pear"));
//! # Ok::<(), terset::Error>(())
//! ```

mod cell_syntax;
mod child_table;
mod codec;
mod compact;
mod entry_syntax;
mod error;
mod format17_dict;
mod format17_encode;
mod format17_inline;
mod format17_iso;
mod format17_rules;
mod format17_unicode;
mod header_order;
mod json;
mod log;
#[cfg(feature = "serde")]
mod serde_support;
mod table_encode;
mod value;
mod write_profile;

pub use cell_syntax::RULES;
pub use codec::{
    decode, encode, encode_with, encode_with_rules, static_rules, EncodeOptions, EncodeProfile,
    EncodedWithRules, FormatVersion,
};
pub use error::{Error, ErrorKind};
pub use log::{
    append_log, create_log, encode_rows_stream, format_log_row, log_rules_for, read_log, slice_log,
    Log, LogColumn, LogError, LogInput, LogOptions, LogSlice,
};
#[cfg(feature = "serde")]
pub use serde_support::{decode_serde, encode_serde, from_str, to_string, to_string_with};
pub use value::{JsonObject, JsonString, JsonValue};
pub use write_profile::{
    iter_rows, read_rows, write_prompt, RowStream, WriteColumn, WriteColumnType, WriteDefault,
    WriteOptions,
};

/// Return the fitted rules for canonical Terset text or a Log header.
pub fn rules_for(text: &str) -> Result<String, Error> {
    let header = text.split('\n').next().unwrap_or_default();
    let last = header.rsplit('\t').next().unwrap_or_default();
    if last.starts_with("@log") {
        return log_rules_for(header).map_err(|error| Error::syntax(error.to_string()));
    }
    codec::rules_for(text)
}
