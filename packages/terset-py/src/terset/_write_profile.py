"""Prompts and typed rows for the Terset write profile."""

from collections.abc import Iterable, Iterator, Sequence
import json
import math
import re
from typing import Literal, NamedTuple, TypedDict

from ._terset import JsonObject, JsonValue, _KEY, _unicode

_END_LINE = "END_ROWS"
_COMPACT_END_LINE = "---"
_FENCE = re.compile(r"```[A-Za-z0-9_-]*")
_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?")
# A zero value needs an unsigned all-zero spelling. This rejects negative zero and underflow.
_ZERO = re.compile(r"0(?:\.0+)?(?:[eE][+-]?[0-9]+)?")
_TYPE_WORDS = {"string": "text", "number": "number", "boolean": "true or false"}
_COMPACT_TYPE_WORDS = {"string": "str", "number": "num", "boolean": "1/0"}
_ColumnType = Literal["string", "number", "boolean"]


class _WriteColumnRequired(TypedDict):
    path: str
    type: _ColumnType


class WriteColumn(_WriteColumnRequired, total=False):
    default: str | int | float | bool
    prefix: str
    suffix: str
    nullable: bool


class _Column(NamedTuple):
    path: str
    type: _ColumnType
    root: str
    child: str | None
    has_default: bool
    default: str | int | float | bool | None
    prefix: str | None
    suffix: str | None
    nullable: bool


def _resolve_options(
    compact: bool = False,
    trim_trailing_tabs: bool | None = None,
    short_booleans: bool | None = None,
    end_line: str | None = None,
) -> tuple[bool, bool, bool, str]:
    resolved_end = end_line if end_line is not None else (_COMPACT_END_LINE if compact else _END_LINE)
    if not isinstance(resolved_end, str) or not resolved_end or any(c in resolved_end for c in "\t\r\n") or resolved_end.strip() != resolved_end:
        raise ValueError("Invalid write-profile end_line.")
    return (
        compact,
        compact if trim_trailing_tabs is None else trim_trailing_tabs,
        compact if short_booleans is None else short_booleans,
        resolved_end,
    )


def _read_columns(columns: Sequence[WriteColumn]) -> list[_Column]:
    if not isinstance(columns, Sequence) or not columns:
        raise ValueError("Expected at least one write-profile column.")
    paths: set[str] = set()
    parents: set[str] = set()
    result = []
    for column in columns:
        if not isinstance(column, dict) or not isinstance(path := column.get("path"), str):
            raise ValueError("Expected a column with a path and type.")
        kind = column.get("type")
        if kind != "string" and kind != "number" and kind != "boolean":
            raise ValueError(f"Invalid type for column {path!r}.")
        segments = path.split(".")
        if len(segments) > 2 or not all(_KEY.fullmatch(segment) for segment in segments):
            raise ValueError(f"Invalid column path {path!r}.")
        root = segments[0]
        child = segments[1] if len(segments) == 2 else None
        if path in paths:
            raise ValueError(f"Duplicate column path {path}.")
        if root in (parents if child is None else paths):
            raise ValueError(f"Column {root} cannot be both a field and an object.")
        has_default = "default" in column and column["default"] is not None
        default_val = column.get("default") if has_default else None
        if has_default:
            if kind == "string" and not isinstance(default_val, str):
                raise ValueError(f"Invalid default for column {path}.")
            if kind == "boolean" and not isinstance(default_val, bool):
                raise ValueError(f"Invalid default for column {path}.")
            if kind == "number":
                if isinstance(default_val, bool) or not isinstance(default_val, (int, float)) or not math.isfinite(float(default_val)) or (math.copysign(1.0, float(default_val)) < 0 and float(default_val) == 0):
                    raise ValueError(f"Invalid default for column {path}.")
        prefix = column.get("prefix")
        suffix = column.get("suffix")
        if (prefix is not None or suffix is not None) and kind != "string":
            raise ValueError(f"Prefix/suffix only allowed on string column {path}.")
        nullable = column.get("nullable") is True
        paths.add(path)
        if child is not None:
            parents.add(root)
        result.append(_Column(path, kind, root, child, has_default, default_val, prefix, suffix, nullable))
    return result


def _format_column_spec(column: _Column, compact: bool, short_bools: bool) -> str:
    short = short_bools if column.type == "boolean" else compact
    type_word = _COMPACT_TYPE_WORDS[column.type] if short else _TYPE_WORDS[column.type]
    extras: list[str] = []
    if column.prefix is not None or column.suffix is not None:
        extras.append(f"omit {column.prefix or ''}*{column.suffix or ''}")
    if column.has_default:
        val_str = ("true" if column.default else "false") if isinstance(column.default, bool) else str(column.default)
        extras.append(f"blank={val_str}")
    if column.nullable:
        extras.append("nullable")
    if extras:
        return f"{column.path} ({type_word}; {', '.join(extras)})"
    return f"{column.path} ({type_word})"


def write_prompt(
    columns: Sequence[WriteColumn],
    *,
    compact: bool = False,
    trim_trailing_tabs: bool | None = None,
    short_booleans: bool | None = None,
    end_line: str | None = None,
) -> str:
    """Build the model's instructions and header for the supplied columns."""
    schema = _read_columns(columns)
    is_compact, trim_tabs, short_bools, resolved_end = _resolve_options(compact, trim_trailing_tabs, short_booleans, end_line)
    has_extras = any(c.has_default or c.prefix is not None or c.suffix is not None or c.nullable for c in schema)
    header = "\t".join(column.path for column in schema)

    fields = ", ".join(_format_column_spec(column, is_compact, short_bools) for column in schema)
    if is_compact:
        reserved = f' Quote "{resolved_end}" or fence lines.' if len(schema) == 1 and schema[0].type == "string" else ""
        trailing = "Omit trailing tabs." if trim_tabs else "Keep trailing tabs."
        return (
            f"Output TSV rows (no header), then {resolved_end}. Fields: {fields}. "
            f'Blank=absent (or default), ""=empty text, JSON-quote tabs/newlines/quotes. {trailing}{reserved}\n{header}'
        )

    reserved = ""
    if len(schema) == 1 and schema[0].type == "string":
        reserved = f" Quote a one-column text value if it is {resolved_end} or a fence line like ``` or ```tsv."
    trailing = "omit trailing tabs" if trim_tabs else "keep trailing tabs"
    blank_note = "Leave absent or default cells blank" if has_extras else "Leave absent cells blank"
    return (
        f"Write the records in the order given. The fields in order are {fields}. A dotted name is a field inside an object.\n\n"
        "Write one tab-separated row per record using the columns below, without repeating the header, "
        f"then write {resolved_end} on its own line. "
        f'{blank_note}, {trailing}, and write "" for empty text. '
        "Write text that contains a tab, a line break or a double quote as a JSON string."
        f"{reserved} Return only the answer.\n{header}"
    )


def _read_cell(cell: str, column: _Column, row: int, short_booleans: bool) -> JsonValue:
    location = f"Row {row} column {column.path}"
    if column.nullable and cell == "null":
        return None
    if column.type == "string":
        if not cell.startswith('"'):
            text = _unicode(cell)
        else:
            message = f"{location} must be a valid JSON string when it starts with a double quote."
            try:
                value: object = json.loads(cell)
            except ValueError as error:
                raise ValueError(message) from error
            if isinstance(value, str):
                text = _unicode(value)
            else:
                raise ValueError(message)
        return (column.prefix or "") + text + (column.suffix or "")
    if column.type == "boolean":
        if cell == "true" or cell == "false":
            return cell == "true"
        if short_booleans and (cell == "1" or cell == "0"):
            return cell == "1"
        raise ValueError(f"{location} must be 1, 0, true or false." if short_booleans else f"{location} must be true or false.")
    if _NUMBER.fullmatch(cell):
        number = float(cell)
        if math.isfinite(number) and (number != 0 or _ZERO.fullmatch(cell)):
            # A whole value within [-2**53, 2**53] is an int whatever its spelling,
            # so json.dumps writes it as JavaScript's JSON.stringify does.
            return int(number) if number.is_integer() and abs(number) <= 2**53 else number
    raise ValueError(f"{location} must be a finite JSON number.")


def _trim_empty_lines(lines: list[str]) -> None:
    while lines and lines[-1] == "":
        lines.pop()


def _parse_row_line(line: str, row: int, schema: list[_Column], trim_tabs: bool, short_bools: bool) -> JsonObject:
    if _FENCE.fullmatch(line):
        raise ValueError(f"Unexpected code fence on row {row}.")
    cells = [] if line == "" and trim_tabs else line.split("\t")
    if trim_tabs:
        if len(cells) > len(schema):
            raise ValueError(f"Row {row} has {len(cells)} cells, expected at most {len(schema)}.")
    elif len(cells) != len(schema):
        raise ValueError(f"Row {row} has {len(cells)} cells, expected {len(schema)}.")
    record: JsonObject = {}
    for idx, column in enumerate(schema):
        cell = cells[idx] if idx < len(cells) else ""
        if cell:
            value = _read_cell(cell, column, row, short_bools)
        elif column.has_default:
            value = column.default
        else:
            continue
        if column.child is None:
            record[column.root] = value
        else:
            nested = record.get(column.root)
            if not isinstance(nested, dict):
                nested = {}
                record[column.root] = nested
            nested[column.child] = value
    return record


def read_rows(
    text: str,
    columns: Sequence[WriteColumn],
    *,
    compact: bool = False,
    trim_trailing_tabs: bool | None = None,
    short_booleans: bool | None = None,
    end_line: str | None = None,
) -> list[JsonObject]:
    """Read the rows of a write-profile answer with the supplied columns.

    A whole number within [-2**53, 2**53] becomes an int whatever its spelling.
    Other numbers are floats. A broken answer raises ValueError.
    """
    schema = _read_columns(columns)
    _, trim_tabs, short_bools, resolved_end = _resolve_options(compact, trim_trailing_tabs, short_booleans, end_line)
    if not isinstance(text, str):
        raise ValueError("Expected write-profile answer text.")
    normalized = text.replace("\r\n", "\n")
    if "\r" in normalized:
        raise ValueError("Expected LF or CRLF line endings.")
    lines = normalized.split("\n")
    _trim_empty_lines(lines)
    if lines and _FENCE.fullmatch(lines[0]):
        try:
            closing = lines.index("```", 1)
        except ValueError as error:
            raise ValueError("Missing closing code fence.") from error
        if closing != len(lines) - 1:
            raise ValueError("Unexpected content after the closing code fence.")
        lines = lines[1:closing]
        _trim_empty_lines(lines)
    try:
        end = lines.index(resolved_end)
    except ValueError as error:
        raise ValueError(f"Missing {resolved_end} end line.") from error
    if end != len(lines) - 1:
        raise ValueError(f"Unexpected content after {resolved_end}.")
    lines.pop()

    return [_parse_row_line(line, row, schema, trim_tabs, short_bools) for row, line in enumerate(lines, 1)]


def iter_rows(
    chunks: Iterable[str],
    columns: Sequence[WriteColumn],
    *,
    compact: bool = False,
    trim_trailing_tabs: bool | None = None,
    short_booleans: bool | None = None,
    end_line: str | None = None,
) -> Iterator[JsonObject]:
    """Incrementally yield typed write-profile rows from a streamed LLM response."""
    schema = _read_columns(columns)
    _, trim_tabs, short_bools, resolved_end = _resolve_options(compact, trim_trailing_tabs, short_booleans, end_line)
    buffer = ""
    first_line = True
    fenced = False
    saw_end = False
    saw_close_fence = False
    row_index = 0

    def handle_line(raw_line: str) -> JsonObject | None:
        nonlocal first_line, fenced, saw_end, saw_close_fence, row_index
        line = raw_line[:-1] if raw_line.endswith("\r") else raw_line
        if "\r" in line:
            raise ValueError("Expected LF or CRLF line endings.")
        if first_line:
            first_line = False
            if _FENCE.fullmatch(line):
                fenced = True
                return None
        if saw_close_fence:
            if line != "":
                raise ValueError("Unexpected content after the closing code fence.")
            return None
        if saw_end:
            if fenced and line == "```":
                saw_close_fence = True
                return None
            if line != "":
                raise ValueError(f"Unexpected content after {resolved_end}.")
            return None
        if line == resolved_end:
            saw_end = True
            return None
        row_index += 1
        return _parse_row_line(line, row_index, schema, trim_tabs, short_bools)

    for chunk in chunks:
        if not isinstance(chunk, str):
            raise ValueError("Expected write-profile answer text.")
        buffer += chunk
        while True:
            nl = buffer.find("\n")
            if nl < 0:
                break
            record = handle_line(buffer[:nl])
            buffer = buffer[nl + 1:]
            if record is not None:
                yield record
    if buffer:
        if "\r" in buffer:
            raise ValueError("Expected LF or CRLF line endings.")
        record = handle_line(buffer)
        if record is not None:
            yield record
    if fenced and not saw_close_fence:
        raise ValueError("Missing closing code fence.")
    if not saw_end:
        raise ValueError(f"Missing {resolved_end} end line.")
