"""Prompts and typed rows for the Terset write profile."""

from collections.abc import Sequence
import json
import math
import re
from typing import Literal, NamedTuple, TypedDict

from ._terset import JsonObject, _KEY, _unicode

_END_LINE = "END_ROWS"
_FENCE = re.compile(r"```[A-Za-z0-9_-]*")
_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?")
# A zero value needs an unsigned all-zero spelling. This rejects negative zero and underflow.
_ZERO = re.compile(r"0(?:\.0+)?(?:[eE][+-]?[0-9]+)?")
_TYPE_WORDS ={"string": "text", "number": "number", "boolean": "true or false"}
_ColumnType = Literal["string", "number", "boolean"]


class WriteColumn(TypedDict):
    path: str
    type: _ColumnType


class _Column(NamedTuple):
    path: str
    type: _ColumnType
    root: str
    child: str | None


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
        paths.add(path)
        if child is not None:
            parents.add(root)
        result.append(_Column(path, kind, root, child))
    return result


def write_prompt(columns: Sequence[WriteColumn]) -> str:
    """Build the model's instructions and header for the supplied columns."""
    schema = _read_columns(columns)
    fields = ", ".join(f"{column.path} ({_TYPE_WORDS[column.type]})" for column in schema)
    reserved = ""
    if len(schema) == 1 and schema[0].type == "string":
        reserved = " Quote a one-column text value if it is END_ROWS or a fence line like ``` or ```tsv."
    header = "\t".join(column.path for column in schema)
    return (
        f"Write the records in the order given. The fields in order are {fields}. A dotted name is a field inside an object.\n\n"
        "Write one tab-separated row per record using the columns below, without repeating the header, "
        f"then write {_END_LINE} on its own line. "
        'Leave absent cells blank, keep trailing tabs, and write "" for empty text. '
        "Write text that contains a tab, a line break or a double quote as a JSON string."
        f"{reserved} Return only the answer.\n{header}"
    )


def _read_cell(cell: str, column: _Column, row: int) -> str | int | float | bool:
    location = f"Row {row} column {column.path}"
    if column.type == "string":
        if not cell.startswith('"'):
            return _unicode(cell)
        message = f"{location} must be a valid JSON string when it starts with a double quote."
        try:
            value: object = json.loads(cell)
        except ValueError as error:
            raise ValueError(message) from error
        if isinstance(value, str):
            return _unicode(value)
        raise ValueError(message)
    if column.type == "boolean":
        if cell == "true" or cell == "false":
            return cell == "true"
        raise ValueError(f"{location} must be true or false.")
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


def read_rows(text: str, columns: Sequence[WriteColumn]) -> list[JsonObject]:
    """Read the rows of a write-profile answer with the supplied columns.

    A whole number within [-2**53, 2**53] becomes an int whatever its spelling.
    Other numbers are floats. A broken answer raises ValueError.
    """
    schema = _read_columns(columns)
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
        end = lines.index(_END_LINE)
    except ValueError as error:
        raise ValueError(f"Missing {_END_LINE} end line.") from error
    if end != len(lines) - 1:
        raise ValueError(f"Unexpected content after {_END_LINE}.")
    lines.pop()

    records: list[JsonObject] = []
    for row, line in enumerate(lines, 1):
        if _FENCE.fullmatch(line):
            raise ValueError(f"Unexpected code fence on row {row}.")
        cells = line.split("\t")
        if len(cells) != len(schema):
            raise ValueError(f"Row {row} has {len(cells)} cells, expected {len(schema)}.")
        record: JsonObject = {}
        for column, cell in zip(schema, cells):
            if not cell:
                continue
            value = _read_cell(cell, column, row)
            if column.child is None:
                record[column.root] = value
            else:
                nested = record.get(column.root)
                if isinstance(nested, dict):
                    nested[column.child] = value
                else:
                    record[column.root] = {column.child: value}
        records.append(record)
    return records
