use std::fmt;

/// Category of error returned by Terset operations.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErrorKind {
    /// Invalid input value passed to an encoder (e.g. non-finite number, `-0.0`, non-root scalar).
    InvalidInput,
    /// Invalid or noncanonical Terset text passed to a decoder or `rules_for`.
    Syntax,
    /// Value or document exceeded the maximum nesting depth of 500.
    DepthLimit,
    /// Invalid format version or encode profile string.
    InvalidFormat,
    /// Invalid write-profile column definition or options.
    InvalidColumn,
    /// Invalid write-profile answer text.
    WriteProfile,
}

/// Error returned by Terset encoding, decoding, and write-profile functions.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Error {
    kind: ErrorKind,
    message: String,
}

impl Error {
    pub(crate) fn new(kind: ErrorKind, message: impl Into<String>) -> Self {
        Self {
            kind,
            message: message.into(),
        }
    }

    pub(crate) fn syntax(message: impl Into<String>) -> Self {
        Self::new(ErrorKind::Syntax, message)
    }

    pub(crate) fn invalid_input(message: impl Into<String>) -> Self {
        Self::new(ErrorKind::InvalidInput, message)
    }

    pub(crate) fn depth_limit() -> Self {
        Self::new(ErrorKind::DepthLimit, "Maximum JSON depth is 500.")
    }

    pub(crate) fn write_profile(message: impl Into<String>) -> Self {
        Self::new(ErrorKind::WriteProfile, message)
    }

    pub(crate) fn invalid_column(message: impl Into<String>) -> Self {
        Self::new(ErrorKind::InvalidColumn, message)
    }

    /// Returns the category of this error.
    pub fn kind(&self) -> ErrorKind {
        self.kind
    }

    /// Returns the human-readable error message.
    pub fn message(&self) -> &str {
        &self.message
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for Error {}
