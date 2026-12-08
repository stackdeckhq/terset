"""Terset Log version 1."""

from collections.abc import Iterable, Iterator, Sequence
from dataclasses import dataclass
import json
import math
import re
from typing import Literal, TypedDict, TypeGuard

from ._terset import JsonObject, JsonValue, _TROUBLE, _WHITESPACE, _number, _quote, _quoted_end, _unicode
from ._write_profile import WriteColumn, _Column, _FENCE, _NUMBER, _read_cell, _read_columns, read_rows

_PATH = r"[A-Za-z_$][A-Za-z0-9_$-]*(?:\.[A-Za-z_$][A-Za-z0-9_$-]*)?"
_COLUMN_HEAD = re.compile(rf"({_PATH}):(string|number|boolean)(\?)?")
_MARKERS = {
    "@log": (False, False),
    "@log:trim": (True, False),
    "@log:bool01": (False, True),
    "@log:trim,bool01": (True, True),
}
_SURROGATE = re.compile(r"[\ud800-\udfff]")
_COLUMN_KEYS = {"path", "type", "nullable", "prefix", "suffix", "default"}
_MAX_SAFE_INTEGER = (1 << 53) - 1


class LogError(ValueError):
    """A Log failure identified by a stable error code."""

    def __init__(self, code: str, message: str):
        super().__init__(f"{code}: {message}")
        self.code = code


class LogOptions(TypedDict, total=False):
    trim_trailing_tabs: bool
    short_booleans: bool


@dataclass(frozen=True)
class Log:
    """The header, original row lines, and decoded records of a valid log."""

    header: str
    columns: list[WriteColumn]
    options: LogOptions
    rows: list[str]
    records: list[JsonObject]


@dataclass
class _Schema:
    columns: list[WriteColumn]
    parsed: list[_Column]
    fields: dict[str, set[str] | None]
    trim: bool
    short: bool


def _prepare(columns: list[WriteColumn], trim: bool, short: bool) -> _Schema:
    try:
        parsed = _read_columns(columns)
    except ValueError as error:
        raise LogError("schema", str(error)) from error
    fields: dict[str, set[str] | None] = {}
    for column in parsed:
        if column.child is None:
            fields[column.root] = None
        else:
            children = fields.setdefault(column.root, set())
            assert children is not None  # The column reader checked for path conflicts.
            children.add(column.child)
    return _Schema(columns, parsed, fields, trim, short)


def _valid_number(value: object) -> TypeGuard[int | float]:
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        number = float(value)
    except OverflowError:
        return False
    return (
        math.isfinite(number)
        and (number != 0 or math.copysign(1, number) > 0)
        and (not isinstance(value, int) or int(number) == value)
    )


def _checked_column(column: WriteColumn) -> WriteColumn:
    bad = LogError("schema", "Invalid column declaration")
    if not isinstance(column, dict) or column.keys() - _COLUMN_KEYS:
        raise bad
    path, kind = column.get("path"), column.get("type")
    if not isinstance(path, str) or not re.fullmatch(_PATH, path) or kind not in ("string", "number", "boolean"):
        raise bad
    checked = column.copy()
    if "nullable" in column and type(column["nullable"]) is not bool:
        raise bad
    for key in ("prefix", "suffix"):
        if key in column:
            affix = column[key]
            if kind != "string" or not isinstance(affix, str) or _SURROGATE.search(_unicode(affix)):
                raise bad
            checked[key] = _unicode(affix)
    if "default" in column:
        value = column["default"]
        if kind == "string" and isinstance(value, str) and not _SURROGATE.search(_unicode(value)):
            checked["default"] = _unicode(value)
        elif not ((kind == "number" and _valid_number(value)) or (kind == "boolean" and type(value) is bool)):
            raise bad
    return checked


def _schema_for(columns: Sequence[WriteColumn], options: LogOptions | None) -> _Schema:
    if not isinstance(columns, Sequence) or not columns:
        raise LogError("schema", "Expected at least one column")
    if options is None:
        options = {}
    if not isinstance(options, dict) or any(
        key not in ("trim_trailing_tabs", "short_booleans") or type(value) is not bool
        for key, value in options.items()
    ):
        raise LogError("schema", "Invalid log options")
    return _prepare(
        [_checked_column(column) for column in columns],
        options.get("trim_trailing_tabs", False),
        options.get("short_booleans", False),
    )


def _bare_text(value: str) -> bool:
    return bool(value) and not value.startswith('"') and not _TROUBLE.search(value)


def _header_value(value: str) -> str:
    if _bare_text(value) and value.strip(_WHITESPACE) == value and "*" not in value and "=" not in value:
        return value
    return _quote(value)


def _column_spec(column: WriteColumn) -> str:
    text = f"{column['path']}:{column['type']}"
    if column.get("nullable", False):
        text += "?"
    prefix, suffix = column.get("prefix", ""), column.get("suffix", "")
    if prefix or suffix:
        text += "~" + (prefix and _header_value(prefix)) + "*" + (suffix and _header_value(suffix))
    if "default" in column:
        value = column["default"]
        if isinstance(value, str):
            text += "=" + _header_value(value)
        elif isinstance(value, bool):
            text += "=true" if value else "=false"
        else:
            text += "=" + _number(value)
    return text


def _header_line(schema: _Schema) -> str:
    marker = next(marker for marker, flags in _MARKERS.items() if flags == (schema.trim, schema.short))
    return "\t".join([*map(_column_spec, schema.columns), marker])


def _parse_column(cell: str) -> WriteColumn:
    bad = LogError("header", f"Invalid column {cell!r}")
    match = _COLUMN_HEAD.match(cell)
    if match is None:
        raise bad
    path, raw_kind, nullable = match.groups()
    kind: Literal["string", "number", "boolean"]
    if raw_kind == "string":
        kind = "string"
    elif raw_kind == "number":
        kind = "number"
    elif raw_kind == "boolean":
        kind = "boolean"
    else:
        raise bad
    column: WriteColumn = {"path": path, "type": kind}
    if nullable:
        column["nullable"] = True
    pos = match.end()

    def read_value(stop: str) -> str:
        nonlocal pos
        start = pos
        if cell[pos:pos + 1] == '"':
            pos = _quoted_end(cell, pos)
            if pos < 0:
                raise bad
            try:
                value = _unicode(json.loads(cell[start:pos]))
            except ValueError as error:
                raise bad from error
            if _SURROGATE.search(value):
                raise bad
            return value
        while pos < len(cell) and cell[pos] != stop:
            pos += 1
        return cell[start:pos]

    if cell[pos:pos + 1] == "~":
        if kind != "string":
            raise bad
        pos += 1
        prefix = read_value("*")
        if cell[pos:pos + 1] != "*":
            raise bad
        pos += 1
        suffix = read_value("=")
        if prefix:
            column["prefix"] = prefix
        if suffix:
            column["suffix"] = suffix
    if cell[pos:pos + 1] == "=":
        pos += 1
        raw = cell[pos:]
        if kind == "string":
            column["default"] = read_value("")
        elif kind == "boolean" and raw in ("true", "false"):
            column["default"] = raw == "true"
            pos = len(cell)
        elif kind == "number" and _NUMBER.fullmatch(raw) and _valid_number(number := float(raw)):
            column["default"] = int(number) if number.is_integer() and abs(number) <= 2**53 else number
            pos = len(cell)
        else:
            raise bad
    if pos != len(cell) or _column_spec(column) != cell:
        raise bad
    return column


def _read_header(header: str) -> _Schema:
    *cells, marker = header.split("\t")
    flags = _MARKERS.get(marker)
    if not cells or flags is None:
        raise LogError("header", "A log needs columns and a final @log marker")
    return _prepare([_parse_column(cell) for cell in cells], *flags)


def _write_cell(value: JsonValue, column: _Column, short: bool) -> str:
    def bad(message: str) -> LogError:
        return LogError("record", f"Column {column.path}: {message}")

    if value is None:
        if column.nullable:
            return "null"
        raise bad("Expected a non-null value")
    if column.type == "boolean":
        if type(value) is not bool:
            raise bad("Expected a boolean")
        if value == column.default:
            return ""
        return ("1" if value else "0") if short else ("true" if value else "false")
    if column.type == "number":
        if not _valid_number(value):
            raise bad("Expected a finite binary64 number other than negative zero")
        return "" if value == column.default else _number(value)
    if not isinstance(value, str):
        raise bad("Expected text")
    value = _unicode(value)
    if value == column.default:
        return ""
    prefix, suffix = column.prefix or "", column.suffix or ""
    remainder = value.removeprefix(prefix)
    if not value.startswith(prefix) or not remainder.endswith(suffix):
        raise bad("Expected the column's prefix and suffix")
    text = remainder.removesuffix(suffix)
    return text if _bare_text(text) and not (column.nullable and text == "null") else _quote(text)


def _write_row(record: object, schema: _Schema) -> str:
    if not isinstance(record, dict):
        raise LogError("record", "Expected a record object")
    for key, value in record.items():
        if key not in schema.fields:
            raise LogError("record", f"Field {key!r} has no column")
        children = schema.fields[key]
        if children is not None and (not isinstance(value, dict) or not value or value.keys() - children):
            raise LogError("record", f"Empty nested object or invalid field under {key!r}")

    cells = []
    for column in schema.parsed:
        obj, key = (record, column.root) if column.child is None else (record.get(column.root, {}), column.child)
        if key in obj:
            cells.append(_write_cell(obj[key], column, schema.short))
        elif column.has_default:
            raise LogError("record", f"Defaulted field {column.path} cannot be omitted")
        else:
            cells.append("")
    if schema.trim:
        while cells and not cells[-1]:
            cells.pop()
    row = "\t".join(cells)
    return _quote(row) if row in ("END_ROWS", "---") or _FENCE.fullmatch(row) else row


def create_log(columns: Sequence[WriteColumn], options: LogOptions | None = None) -> str:
    """Create a Log version 1 header followed by LF."""
    return _header_line(_schema_for(columns, options)) + "\n"


def read_log(text: str) -> Log:
    """Read and validate the whole canonical log."""
    if not text:
        raise LogError("empty", "Empty log")
    if "\r" in text:
        raise LogError("line-ending", "CR in a log")
    if not text.endswith("\n"):
        raise LogError("unterminated", "A log ends with LF")
    header, *rows = text[:-1].split("\n")
    schema = _read_header(header)
    records = []
    for index, row in enumerate(rows, 1):
        parts = row.split("\t")
        width = len(schema.parsed)
        if len(parts) > width or (not schema.trim and len(parts) != width):
            raise LogError("width", f"Wrong cell count on row {index}")
        record: JsonObject = {}
        for at, column in enumerate(schema.parsed):
            cell = parts[at] if at < len(parts) else ""
            if cell:
                try:
                    value = _read_cell(cell, column, index, schema.short)
                except ValueError as error:
                    raise LogError("cell", str(error)) from error
            elif column.has_default:
                value = column.default
            else:
                continue
            if column.child is None:
                record[column.root] = value
            else:
                nested = record.setdefault(column.root, {})
                assert isinstance(nested, dict)  # The schema excludes field/parent collisions.
                nested[column.child] = value
        if _write_row(record, schema) != row:
            raise LogError("canonical", f"Noncanonical row {index}")
        records.append(record)
    opts: LogOptions = {"trim_trailing_tabs": schema.trim, "short_booleans": schema.short}
    return Log(header, schema.columns, opts, rows, records)


def append_log(text: str, records_or_answer: Sequence[JsonObject] | str) -> str:
    """Append records or a write-profile answer as canonical rows."""
    log = read_log(text)
    records: Sequence[JsonObject]
    if isinstance(records_or_answer, str):
        try:
            records = read_rows(records_or_answer, log.columns, **log.options)
        except ValueError as error:
            raise LogError("answer", str(error)) from error
    else:
        records = records_or_answer
        if not isinstance(records, Sequence):
            raise LogError("record", "Expected a sequence of records")
    schema = _prepare(log.columns, log.options["trim_trailing_tabs"], log.options["short_booleans"])
    return text + "".join(_write_row(record, schema) + "\n" for record in records)


def slice_log(text: str, selection: dict[str, object]) -> str:
    """Select complete rows after validating the entire log."""
    log = read_log(text)
    bad = LogError("argument", "Invalid slice")

    def size(value: object) -> int:
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            raise bad
        if not 0 <= value <= _MAX_SAFE_INTEGER or int(value) != value:
            raise bad
        return int(value)

    if not isinstance(selection, dict):
        raise bad
    kind = selection.get("kind")
    if kind == "range" and selection.keys() == {"kind", "start", "end"}:
        start, end = size(selection["start"]), size(selection["end"])
        if start > end:
            raise bad
        rows = log.rows[start:end]
    elif kind in ("head", "tail") and selection.keys() == {"kind", "count"}:
        count = size(selection["count"])
        rows = log.rows[:count] if kind == "head" else log.rows[max(0, len(log.rows) - count):]
    else:
        raise bad
    return "\n".join([log.header, *rows, ""])


def log_rules_for(text: str) -> str:
    """Fit Log guidance to the first line alone."""
    schema = _read_header(text.partition("\n")[0])
    columns = schema.parsed
    sentences = [
        "The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. "
        "The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type."
    ]
    defaults = sum(column.has_default for column in columns)
    if not defaults:
        sentences.append("Empty cells mean absent.")
    elif defaults < len(columns):
        sentences.append("An empty cell means absent, unless its column has a default.")
    if any(column.type == "string" for column in columns):
        sentences.append("A text cell that starts with a double quote is a JSON string.")
    if any(column.child is not None for column in columns):
        sentences.append("Header a.b is field b in object a.")
    if any(column.nullable for column in columns):
        sentences.append("path:type? accepts null.")
    if any(column.prefix or column.suffix for column in columns):
        sentences.append("path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.")
    if defaults:
        sentences.append("path:type=v means a blank cell is v.")
    if schema.trim:
        sentences.append("With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.")
    if schema.short:
        sentences.append("With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.")
    return " ".join(sentences)


def format_log_row(columns: Sequence[WriteColumn], record: JsonObject, options: LogOptions | None = None) -> str:
    """Format one canonical row without its terminating LF."""
    return _write_row(record, _schema_for(columns, options))


def encode_rows_stream(
    columns: Sequence[WriteColumn], rows: Iterable[JsonObject], options: LogOptions | None = None,
) -> Iterator[str]:
    """Yield the header, then pull and format one LF-terminated row at a time."""
    schema = _schema_for(columns, options)
    yield _header_line(schema) + "\n"
    for row in rows:
        yield _write_row(row, schema) + "\n"
