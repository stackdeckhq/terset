"""Read and write Terset text without runtime dependencies."""

from ._terset import (RULES, EncodedWithRules, EncodeProfile, FormatVersion, JsonInputRoot, JsonInputValue, JsonObject, JsonRoot,
                      JsonValue, decode, encode, encode_with_rules, static_rules, rules_for as _format_rules_for)
from ._write_profile import WriteColumn, iter_rows, read_rows, write_prompt
from .log import Log, LogError, LogOptions, append_log, create_log, encode_rows_stream, format_log_row, log_rules_for, read_log, slice_log

__all__ = ["RULES", "EncodeProfile", "EncodedWithRules", "FormatVersion", "JsonInputRoot", "JsonInputValue", "JsonObject", "JsonRoot",
           "JsonValue", "Log", "LogError", "LogOptions", "WriteColumn", "append_log", "create_log", "decode", "encode", "encode_with_rules",
           "encode_rows_stream", "format_log_row", "iter_rows", "log_rules_for", "read_log", "read_rows",
           "rules_for", "static_rules", "slice_log", "write_prompt"]


def rules_for(text: str) -> str:
    """Return only the rules needed by the supplied format text or Log header."""
    if isinstance(text, str) and text.partition("\n")[0].rsplit("\t", 1)[-1].startswith("@log"):
        return log_rules_for(text)
    return _format_rules_for(text)
