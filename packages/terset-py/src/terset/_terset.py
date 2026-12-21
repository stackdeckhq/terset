"""The Terset format, with JavaScript binary64 number semantics."""

from __future__ import annotations

import heapq
import json
import math
import re
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Final, Literal, NamedTuple, TypeAlias, TypeGuard, cast, overload

from . import _format17
from ._compact_table import (
    NONE_MOD,
    ColumnModifier,
    apply_template,
    choose_column_modifier,
    decode_template_inner,
    encode_modified_cell,
    format_modifier,
    generate_sequence_value,
    has_header_modifier,
    is_hoisted,
    is_hoisted_heading,
    parse_header_cell,
    utf8_bytes,
)
from ._format17_iso import expand_iso

JsonValue: TypeAlias = "None | bool | int | float | str | list[JsonValue] | dict[str, JsonValue]"
JsonObject: TypeAlias = dict[str, JsonValue]
JsonRoot: TypeAlias = "JsonObject | list[JsonValue]"
# Both input aliases use read-only types so type checkers accept narrower
# list and dict types. Every runtime container must be a built-in list or dict.
# Tuples, other sequences, other mappings and container subclasses raise TypeError.
JsonInputValue: TypeAlias = "None | bool | int | float | str | Sequence[JsonInputValue] | Mapping[str, JsonInputValue]"
JsonInputRoot: TypeAlias = "Mapping[str, JsonInputValue] | Sequence[JsonInputValue]"

_MAX_JSON_DEPTH = 500
_MAX_HEADER_SEGMENTS = 8
_MAX_ENTRY_SEGMENTS = 8
_MAX_CHILD_DEPTH = 3
_MIN_PATH_SAVINGS_BYTES = 256
_MIN_MIXED_SAVINGS_BYTES = 256
_MIN_CHILD_SAVINGS_BYTES = 256
_MIN_COMPACT_SAVINGS_BYTES = 32
_CHILD_SUFFIX = "[]"
_CHILD_TAG = "\t "
_DEPTH_ERROR = "Maximum JSON depth is 500."
_HeaderTrie: TypeAlias = "dict[str, _HeaderTrie | None]"

EncodeProfile: TypeAlias = Literal["compact", "readable"]
FormatVersion: TypeAlias = Literal["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"]

_RULES_1_4 = [
    ("table", "Tables use tab-separated headers and rows."),
    ("empty", "Empty cells mean absent."),
    ("named", "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent."),
    ("breakRow", "A row with fewer cells than the header lists all its fields as name=value."),
    ("quoted", "JSON quotes distinguish numeric, boolean or null text from scalars."),
    ("json", "Nested cells use JSON."),
    ("id", "A leading bare id header marks string IDs."),
    ("keyed", "name{N} has N entries; the @key column holds each entry's key and is not a field."),
    ("nested", "Header a.b is field b in object a."),
    ("path", "Key a/b is field b in object a."),
    ("labeledCell", "A cell written as name=value under its own column belongs to that column."),
]
_FITTED_RULES = [
    *_RULES_1_4,
    ("child", "For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent’s list cell."),
    ("childTag", "With several child columns, a tab and space mark the child field before its rows."),
    ("constCol", "col==v is constant for all rows (omitted)."),
    ("seqCol", "col+=s[,d] generates a sequence by d (default +1, omitted)."),
    ("templateCol", "col~p*s (or col~p*m*s with left|right) wraps cells as text."),
    ("defaultCol", "col=v sets blank default v."),
    ("nullableNested", "a?.b=null sets a to null."),
]

RULES = " ".join(sentence for _, sentence in _RULES_1_4)

# Ends the header of a table whose rows carry name=value cells.
_NAMED_MARKER = "name=value"


def rules_for(text: str) -> str:
    """Return the rules needed by canonical text, with decode's validation."""
    features: set[str] = set()
    _, v17 = _read_any_version(text, features)
    return _format17.rules17(features) if v17 else _legacy_rules(features)


def _legacy_rules(features: set[str]) -> str:
    return " ".join(sentence for feature, sentence in _FITTED_RULES if feature in features)

_KEY = re.compile(r"[A-Za-z_$][A-Za-z0-9_$.-]*\Z")
_NUMBER = re.compile(r"[-+]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][-+]?[0-9]+)?\Z")
_ENTRY = re.compile(r'^("(?:[^"\\]|\\.)*"|[A-Za-z_$][A-Za-z0-9_$.-]*)(?:\[([0-9]+)\]|\{([0-9]+)\})?:([\s\S]*)\Z')
_ENTRY_KEY = re.compile(r"[A-Za-z_$][A-Za-z0-9_$.-]*")
_ENTRY_TAIL = re.compile(r"(?:\[([0-9]+)\]|\{([0-9]+)\})?:([\s\S]*)\Z")
_TROUBLE = re.compile(r"[\x00-\x1f\x7f\x85\u2028\u2029\ud800-\udfff]")
_WHITESPACE = "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WORDS = {"true", "false", "null", "undefined", "NaN", "Infinity", "-Infinity"}


def _unicode(text: str) -> str:
    # Python normally stores astral characters as one code point. Accept
    # explicit UTF-16 pairs too, keeping unpaired surrogates unchanged.
    return re.sub(r"[\ud800-\udbff][\udc00-\udfff]", lambda match: chr(0x10000 + ((ord(match[0][0]) - 0xD800) << 10) + ord(match[0][1]) - 0xDC00), text)


def _bare(text: str) -> bool:
    text = _unicode(text)
    return bool(text) and text.strip(_WHITESPACE) == text and not _TROUBLE.search(text) and text[0] not in '\"{[' and not _NUMBER.fullmatch(text) and text not in _WORDS


def _quote(text: str) -> str:
    # ensure_ascii=False keeps astral and non-ASCII text, like JSON.stringify.
    # Only lone surrogate code units must be escaped for UTF-8 transport.
    quoted = json.dumps(_unicode(text), ensure_ascii=False)
    return re.sub(r"[\ud800-\udfff]", lambda match: "\\u%04x" % ord(match[0]), quoted)


def _keys(value: JsonObject) -> list[str]:
    # Object.keys puts canonical array-index keys before other keys.
    indices = [key for key in value if key.isascii() and key.isdigit() and (key == "0" or not key.startswith("0")) and len(key) <= 10 and int(key) < 4294967295]
    index_set = set(indices)
    return sorted(indices, key=int) + [key for key in value if key not in index_set]


def _number(value: int | float) -> str:
    number = float(value)
    if number == 0:
        return "0"
    sign = "-" if number < 0 else ""
    text = repr(abs(number)).lower()
    mantissa, _, exponent = text.partition("e")
    before, _, after = mantissa.partition(".")
    digits = (before + after).lstrip("0")
    power = (int(exponent) if exponent else 0) - len(after)
    digits = digits.rstrip("0")
    # repr provides the shortest round-tripping significant digits. Both
    # runtimes choose the nearest decimal, with even ties. Only placement
    # of the decimal point and exponent notation differ.
    decimal_position = len((before + after).lstrip("0")) + power
    if 0 < decimal_position <= 21:
        body = digits[:decimal_position] + ("." + digits[decimal_position:] if decimal_position < len(digits) else "0" * (decimal_position - len(digits)))
    elif -6 < decimal_position <= 0:
        body = "0." + "0" * -decimal_position + digits
    else:
        exp = decimal_position - 1
        body = digits[0] + ("." + digits[1:] if len(digits) > 1 else "") + "e" + ("+" if exp >= 0 else "-") + str(abs(exp))
    return sign + body


def _validate(value: object) -> None:
    ancestors: set[int] = set()
    stack: list[tuple[object, int, bool]] = [(value, 0, False)]
    while stack:
        item, depth, leaving = stack.pop()
        if leaving:
            ancestors.remove(id(item))
            continue
        if depth > _MAX_JSON_DEPTH:
            raise TypeError(_DEPTH_ERROR)
        if item is None or type(item) in (str, bool):
            continue
        if type(item) is int or type(item) is float:
            try:
                number = float(item)
            except OverflowError as error:
                raise TypeError("Numbers must be finite.") from error
            if not math.isfinite(number) or (number == 0 and math.copysign(1, number) < 0):
                raise TypeError("Numbers must be finite and must not be negative zero.")
            if type(item) is int and int(number) != item:
                raise TypeError("Integers must be exactly representable as binary64 numbers.")
            continue
        if type(item) not in (list, dict):
            raise TypeError("Expected plain JSON data.")
        if id(item) in ancestors:
            raise TypeError("Cyclic JSON data.")
        ancestors.add(id(item))
        stack.append((item, depth, True))
        if isinstance(item, dict):
            if any(type(key) is not str for key in item):
                raise TypeError("JSON object keys must be strings.")
            if len({_unicode(key) for key in item}) != len(item):
                raise TypeError("Object keys must be distinct Unicode strings.")
            stack.extend((child, depth + 1, False) for child in item.values())
        else:
            stack.extend((child, depth + 1, False) for child in cast(list[object], item))


def _json(value: JsonValue, *, quote: Callable[[str], str] = _quote) -> str:
    # Explicit stacks keep the supported depth independent of Python's
    # recursion limit. Separators are emitted as tokens, never as values.
    parts: list[str] = []
    stack: list[tuple[bool, JsonValue]] = [(False, value)]
    while stack:
        literal, item = stack.pop()
        if literal:
            parts.append(cast(str, item))
        elif item is None:
            parts.append("null")
        elif isinstance(item, bool):
            parts.append("true" if item else "false")
        elif isinstance(item, (int, float)):
            parts.append(_number(item))
        elif isinstance(item, str):
            parts.append(quote(item))
        else:
            tokens: list[tuple[bool, JsonValue]] = []
            if isinstance(item, list):
                parts.append("[")
                for index, child in enumerate(item):
                    if index:
                        tokens.append((True, ","))
                    tokens.append((False, child))
                tokens.append((True, "]"))
            else:
                parts.append("{")
                for index, key in enumerate(_keys(item)):
                    if index:
                        tokens.append((True, ","))
                    tokens.extend([(True, quote(key) + ":"), (False, item[key])])
                tokens.append((True, "}"))
            stack.extend(reversed(tokens))
    return "".join(parts)


def _key(text: str) -> str:
    return text if _KEY.fullmatch(text) else _quote(text)


def _cell(value: JsonValue) -> str:
    t = type(value)
    if t is int:
        return str(value)
    if t is bool:
        return "true" if value else "false"
    if value is None:
        return "null"
    if isinstance(value, str):
        return _unicode(value) if _bare(value) else _json(value)
    return _json(value)


def _cell17(value: JsonValue) -> str:
    return _number(value) if type(value) is int else _cell(value)


def _safe_id(text: str) -> bool:
    text = _unicode(text)
    return bool(text) and text.strip(_WHITESPACE) == text and not _TROUBLE.search(text)


def _segment(key: str) -> bool:
    return bool(_KEY.fullmatch(key)) and "." not in key


_Column: TypeAlias = "tuple[list[str], dict[int, JsonValue], int | None, bool]"


def _flatten(path: list[str], values: dict[int, JsonValue], min_present: int,
             allow_nullable: bool = False, nullable_parent_depth: int | None = None,
             sparse_flatten: bool = False) -> list[_Column]:
    if len(values) < min_present:
        return [(path, values, nullable_parent_depth, sparse_flatten)]
    if len(path) >= _MAX_HEADER_SEGMENTS or not all(_segment(key) for key in path):
        return [(path, values, nullable_parent_depth, sparse_flatten)]
    first: JsonObject | None = None
    has_null = False
    for value in values.values():
        if isinstance(value, dict):
            if first is None:
                first = value
        elif allow_nullable and value is None:
            has_null = True
        else:
            return [(path, values, nullable_parent_depth, sparse_flatten)]
    if first is None:
        return [(path, values, nullable_parent_depth, sparse_flatten)]
    keys = _keys(first)
    if not keys or not all(_segment(key) for key in keys):
        return [(path, values, nullable_parent_depth, sparse_flatten)]
    objects: dict[int, JsonObject] = {}
    null_rows: list[int] = []
    uniform = True
    for index, value in values.items():
        if value is None:
            null_rows.append(index)
            continue
        if not isinstance(value, dict):
            return [(path, values, nullable_parent_depth, sparse_flatten)]
        row_keys = _keys(value)
        if not row_keys:
            return [(path, values, nullable_parent_depth, sparse_flatten)]
        if uniform and row_keys != keys:
            if not allow_nullable:
                return [(path, values, nullable_parent_depth, sparse_flatten)]
            uniform = False
        objects[index] = value
    if len(objects) < min_present:
        return [(path, values, nullable_parent_depth, sparse_flatten)]
    if not uniform:
        if len(objects) < 3:
            return [(path, values, nullable_parent_depth, sparse_flatten)]
        merged = _header(list(objects.values()))
        if not merged or not all(_segment(key) for key in merged):
            return [(path, values, nullable_parent_depth, sparse_flatten)]
        keys = merged
    first_key = keys[0]
    if has_null:
        if nullable_parent_depth is not None:
            return [(path, values, nullable_parent_depth, sparse_flatten)]
        if any(obj.get(first_key) is None and first_key in obj for obj in objects.values()):
            return [(path, values, nullable_parent_depth, sparse_flatten)]
    nullable_depth = len(path) - 1 if has_null else nullable_parent_depth
    child_sparse = sparse_flatten or not uniform
    columns: list[_Column] = []
    for key_index, key in enumerate(keys):
        children: dict[int, JsonValue] = {index: obj[key] for index, obj in objects.items() if key in obj}
        if has_null and key_index == 0:
            for index in null_rows:
                children[index] = None
        sub_nullable = nullable_depth if key_index == 0 else None
        columns.extend(_flatten(path + [key], children, min_present, allow_nullable and not has_null, sub_nullable, child_sparse))
    return columns


def _header(rows: list[JsonObject]) -> list[str] | None:
    """One header that every row's own key order fits, or None when none does.

    When several fields may come next, the one seen first wins, so a list whose
    first-seen field order already fits every row keeps exactly that order.
    """
    fields: list[str] = []
    positions: dict[str, int] = {}
    # A field's followers in some row, and how many fields must come before it.
    followers: list[list[int]] = []
    waiting: list[int] = []
    for row in rows:
        previous = -1
        for key in _keys(row):
            index = positions.get(key)
            if index is None:
                index = len(fields)
                positions[key] = index
                fields.append(key)
                followers.append([])
                waiting.append(0)
            if previous >= 0:
                followers[previous].append(index)
                waiting[index] += 1
            previous = index
    if not fields:
        return None
    ready = [index for index, count in enumerate(waiting) if count == 0]
    heapq.heapify(ready)
    order: list[str] = []
    while ready:
        index = heapq.heappop(ready)
        order.append(fields[index])
        for following in followers[index]:
            waiting[following] -= 1
            if waiting[following] == 0:
                heapq.heappush(ready, following)
    # Fields left over sit on a cycle: two rows order the same pair both ways.
    return order if len(order) == len(fields) else None


def _column_heading(path: list[str], typed_id: bool, nullable_parent_depth: int | None = None) -> str:
    if len(path) > 1:
        if nullable_parent_depth is not None:
            return ".".join(f"{seg}?" if i == nullable_parent_depth else seg for i, seg in enumerate(path))
        return ".".join(path)
    field = path[0]
    return _quote(field) if typed_id or "." in field else _key(field)


def _positional_cell(value: JsonValue, raw_id: bool, lone: bool, write_cell: Callable[[JsonValue], str]) -> str:
    if isinstance(value, str):
        if raw_id:
            return _unicode(value)
        if lone and _ENTRY.fullmatch(value):
            return _quote(value)
    return write_cell(value)


def _named_key(field: str) -> str:
    return field if _segment(field) else _quote(field)


def _sparse_split(rows: list[JsonObject], groups: list[list[_Column]], values: list[dict[int, JsonValue]],
                  fields: list[str], first_sparse: int, entry_keys: list[str] | None, ids: bool,
                  lone_ids: bool, write_cell: Callable[[JsonValue], str]) -> tuple[int, int]:
    keyed = bool(entry_keys)
    # Count a tab with each cell. Removing the leading tab on each nonempty
    # line cancels the row LFs and leaves one extra tab on the header.
    base = len("@key") + sum(1 + utf8_bytes(_unicode(key)) for key in entry_keys) if entry_keys else -1
    marker_bytes = 1 + len(_NAMED_MARKER)
    empty_rows = sum(not row for row in rows) if not keyed and first_sparse == 0 else 0
    named = []
    for field, present in zip(fields[first_sparse:], values[first_sparse:]):
        name_bytes = utf8_bytes(_named_key(field)) + 2  # Tab and equals sign.
        named.append(sum(name_bytes + utf8_bytes(write_cell(value)) for value in present.values()))

    def column_bytes(column: _Column, leading: bool, raw_id: bool, lone: bool) -> int:
        path, present, nullable_depth, _ = column
        heading = _column_heading(path, leading and not keyed and path[0] == "id" and not raw_id, nullable_depth)
        return 1 + utf8_bytes(heading) + len(rows) + sum(
            utf8_bytes(_positional_cell(value, raw_id, lone, write_cell)) for value in present.values()
        )

    position = []
    for index, group in enumerate(groups):
        size = 0
        for column_index, column in enumerate(group):
            leading = index == 0 and column_index == 0
            size += column_bytes(column, leading, leading and ids, False)
        position.append(size)
    lone = not keyed and len(groups[0]) == 1
    lone_adjustment = column_bytes(groups[0][0], True, lone_ids, True) - position[0] if lone and first_sparse <= 1 else 0
    named_bytes = sum(named)
    positional_bytes = sum(position[:first_sparse])
    legacy_size = 0
    best_split, best_size = first_sparse, None
    for split in range(first_sparse, len(fields) + 1):
        adjustment = empty_rows if split == 0 else lone_adjustment if split == 1 else 0
        marker = marker_bytes if split < len(fields) else 0
        size = base + positional_bytes + named_bytes + marker + adjustment
        if split == first_sparse:
            legacy_size = size
        # A mixed table needs both the empty-cell and named-cell rules.
        mixed = first_sparse < split < len(fields)
        if (best_size is None or size < best_size) and (not mixed or legacy_size - size >= _MIN_MIXED_SAVINGS_BYTES):
            best_split, best_size = split, size
        if split < len(fields):
            positional_bytes += position[split]
            named_bytes -= named[split - first_sparse]
    assert best_size is not None
    return best_split, best_size


@dataclass(slots=True)
class _Compact16Stats:
    used16: bool = False
    saved_bytes: int = 0
    profile17: bool = False
    javascript: bool = False


@dataclass(slots=True)
class _TablePlan:
    headings: list[str]
    named: bool
    rows: list[str]
    break_rows: set[int]
    split_size: int | None
    active_positions: list[int]
    trim_trailing: bool


def _table_header(headings: list[str], named: bool) -> str:
    return "\t".join([*headings, _NAMED_MARKER] if named else headings)


def _table(value: list[JsonObject], format: FormatVersion, entry_keys: list[str] | None = None,
           max_bytes: int | float = math.inf, write_cell: Callable[[JsonValue], str] = _cell,
           compact16: bool = False, stats: _Compact16Stats | None = None) -> _Text | None:
    plan = _plan_table(value, format, entry_keys, max_bytes, write_cell, compact16=compact16, stats=stats)
    if plan is None:
        return None
    text = "\n".join([_table_header(plan.headings, plan.named), *plan.rows])
    actual_size = utf8_bytes(text)
    if compact16 and plan.break_rows and plan.split_size is not None and actual_size != plan.split_size and stats is not None:
        stats.used16 = True
    # Keep table and path selection on the 1.3 byte counts for legacy formats; 1.6 uses actual compact bytes.
    return _Text(actual_size, text) if compact16 or plan.split_size is None else _Text(plan.split_size, text)


def _plan_table(value: list[JsonObject], format: FormatVersion, entry_keys: list[str] | None,
                max_bytes: int | float, write_cell: Callable[[JsonValue], str],
                *, allow_singleton: bool = False, compact16: bool = False,
                skip_modifier_fields: set[str] | None = None,
                stats: _Compact16Stats | None = None) -> _TablePlan | None:
    if len(value) < (1 if allow_singleton else 2):
        return None
    keyed = bool(entry_keys)
    rows = [{_unicode(key): child for key, child in row.items()} for row in value]
    fields = _keys(rows[0]) if allow_singleton and len(rows) == 1 else _header(rows)
    if not fields:
        return None
    sparse = format in ("1.3", "1.4")
    # Keep only present values so measuring a wide sparse table does not
    # allocate or visit the full grid of potential cells.
    by_field: dict[str, dict[int, JsonValue]] = {field: {} for field in fields}
    for index, row in enumerate(rows):
        for key, child in row.items():
            by_field[key][index] = child
    values = list(by_field.values())
    split = len(fields) if format == "1.0" else next(
        (index for index, present in enumerate(values) if len(present) < len(rows)), len(fields)
    )
    if not sparse and split == len(fields) and len(rows) * (len(fields) - 1) >= max_bytes:
        return None
    width = len(fields) if sparse else split
    min_present = 2 if sparse else len(rows)
    groups = [_flatten([field], present, min_present, compact16) for field, present in zip(fields[:width], values)]
    ids = not keyed and bool(groups) and len(groups[0][0][0]) == 1 and fields[0] == "id" and all(
        _keys(row)[:1] == ["id"] and isinstance(row.get("id"), str)
        and _safe_id(cast(str, row["id"])) for row in rows
    )
    lone_ids = ids and all(not _ENTRY.fullmatch(cast(str, row["id"])) for row in rows)
    first_sparse = split
    split_bytes = None
    if sparse and split < len(fields):
        split, split_bytes = _sparse_split(rows, groups, values, fields, split, entry_keys, ids, lone_ids, write_cell)
        if not compact16 and split_bytes >= max_bytes:
            return None
    columns = [column for group in groups[:split] for column in group]
    break_rows: set[int] = set()
    widest_break = 0
    if format == "1.4" and not keyed and len(columns) >= 4 and first_sparse == 0 and not any(
        nd is not None for _, _, nd, _ in columns
    ):
        for row_index, row in enumerate(rows):
            if row_index in columns[0][1] or not 0 < len(row) < len(columns):
                continue
            filled = sum(row_index in present for _, present, _, _ in columns)
            if filled * 2 < len(columns):
                break_rows.add(row_index)
                widest_break = max(widest_break, len(row))
    if break_rows:
        live = [col for col in columns if any(index not in break_rows for index in col[1])]
        if len(live) > widest_break:
            columns = live

    profile17 = stats is not None and stats.profile17
    javascript = stats is not None and stats.javascript
    modifiers: list[ColumnModifier] = []
    for index, (path, present, nullable_depth, _) in enumerate(columns):
        if not compact16 or break_rows or nullable_depth is not None or (
            len(path) == 1 and skip_modifier_fields is not None and path[0] in skip_modifier_fields
        ):
            modifiers.append(NONE_MOD)
            continue
        modifiers.append(choose_column_modifier(
            present, len(rows), write_cell, _json, _safe_id, _quote, _unicode, _WHITESPACE,
            index == 0 and ids, True, profile17=profile17, javascript=javascript,
        ))

    active_count = sum(0 if is_hoisted(m) else 1 for m in modifiers)
    lone = not keyed and active_count == 1
    if compact16 and lone:
        for i, (path, present, _, _) in enumerate(columns):
            if not is_hoisted(modifiers[i]) and modifiers[i].kind == "template":
                modifiers[i] = choose_column_modifier(
                    present, len(rows), write_cell, _json, _safe_id, _quote, _unicode, _WHITESPACE,
                    i == 0 and ids, True, lambda text: bool(_ENTRY.fullmatch(text)),
                    profile17=profile17, javascript=javascript,
                )

    raw_ids = (lone_ids if lone else ids) and (not modifiers or modifiers[0].kind == "none")
    base_headings = [
        _column_heading(
            path,
            index == 0 and not keyed and fields[0] == "id" and not raw_ids and modifiers[0].kind == "none",
            nullable_depth,
        )
        for index, (path, _, nullable_depth, _) in enumerate(columns)
    ]
    headings = [base + format_modifier(mod) for base, mod in zip(base_headings, modifiers)]
    if not break_rows and split == len(fields) and headings and headings[-1] == _NAMED_MARKER:
        modifiers[-1] = NONE_MOD
        headings[-1] = base_headings[-1]
    labels = [
        position != 0 and (
            any(index in break_rows for index in present)
            or all(type(value) in (int, float) for value in present.values())
        )
        for position, (_, present, _, _) in enumerate(columns)
    ] if break_rows else []

    active_positions: list[int] = []
    next_active = 1 if keyed else 0
    if keyed:
        headings.insert(0, "@key")
        active_positions.append(0)
    for mod in modifiers:
        if is_hoisted(mod):
            active_positions.append(-1)
        else:
            active_positions.append(next_active)
            next_active += 1

    # A name is one field, never a path, so dotted names need quotes.
    names = {field: _named_key(field) for field in fields[split:]}
    named = bool(break_rows) or split < len(fields)
    has_sparse_flatten = compact16 and any(sf for _, _, _, sf in columns)
    has_mod = compact16 and (any(m.kind != "none" for m in modifiers) or any(nd is not None for _, _, nd, _ in columns))
    if (has_mod or has_sparse_flatten) and stats is not None:
        stats.used16 = True
        mod_count = sum(1 for m in modifiers if m.kind != "none")
        if mod_count:
            stats.saved_bytes += mod_count * len(rows)
    trim_trailing = has_mod and not named
    lone_check = (lambda text: bool(_ENTRY.fullmatch(text))) if lone else None
    lines: list[str] = []
    for row_index, row in enumerate(rows):
        if row_index in break_rows:
            lines.append("\t".join(f"{_named_key(key)}={write_cell(row[key])}" for key in _keys(row)))
            continue
        cells: list[str] = []
        if entry_keys:
            cells.append(_unicode(entry_keys[row_index]))
        for index, (_, present, _, _) in enumerate(columns):
            mod = modifiers[index]
            if is_hoisted(mod):
                continue
            if row_index not in present:
                cells.append("")
            elif mod.kind != "none":
                cells.append(encode_modified_cell(present[row_index], mod, write_cell, _safe_id, _quote, _unicode, lone_check))
            else:
                cell = present[row_index]
                raw = _positional_cell(cell, index == 0 and raw_ids, lone, write_cell)
                if break_rows:
                    prefix = base_headings[index] + "="
                    if labels[index]:
                        raw = prefix + raw
                    elif isinstance(cell, str) and raw.startswith(prefix):
                        raw = _quote(cell)
                cells.append(raw)
        if names:
            cells.extend(f"{names[key]}={write_cell(row[key])}" for key in _keys(row) if key in names)
        if trim_trailing:
            while cells and cells[-1] == "":
                cells.pop()
        lines.append("\t".join(cells))
    return _TablePlan(headings, named, lines, break_rows,
                      split_bytes if break_rows else None, active_positions, trim_trailing)


def _list_table(value: JsonValue, format: FormatVersion, size: int | None = None,
                write_cell: Callable[[JsonValue], str] = _cell,
                compact16: bool = False, stats: _Compact16Stats | None = None) -> _Text | None:
    if not isinstance(value, list) or not all(isinstance(row, dict) for row in value):
        return None
    if size is None:
        size = utf8_bytes(_json(value))
    body = _table(cast(list[JsonObject], value), format, max_bytes=size, write_cell=write_cell, compact16=compact16, stats=stats)
    return body if body is not None and body.size < size else None


@dataclass(slots=True)
class _Text:
    # Parents can count a child's JSON or path lines without serializing
    # or copying either candidate again.
    size: int
    parts: str | list[_Text]


def _measured(text: str) -> _Text:
    return _Text(utf8_bytes(text), text)


def _join(parts: list[_Text], separator: _Text | None = None) -> _Text:
    size = sum(part.size for part in parts)
    if separator is None or len(parts) < 2:
        return _Text(size, parts)
    joined = [parts[0]]
    for part in parts[1:]:
        joined.extend((separator, part))
    return _Text(size + (len(parts) - 1) * separator.size, joined)


def _render(text: _Text) -> str:
    if isinstance(text.parts, str):
        return text.parts
    strings: list[str] = []

    def append(part: _Text) -> None:
        if isinstance(part.parts, str):
            strings.append(part.parts)
        else:
            for child in part.parts:
                append(child)

    append(text)
    return "".join(strings)


_SLASH = _measured("/")
_LF = _measured("\n")
_COMMA = _measured(",")
_OPEN_OBJECT = _measured("{")
_CLOSE_OBJECT = _measured("}")
_VALUE_PREFIX = _measured(": ")


def _entry_form(name: _Text, value: JsonValue, compact: _Text, format: FormatVersion,
                write_cell: Callable[[JsonValue], str], compact16: bool = False,
                stats: _Compact16Stats | None = None) -> _Text:
    if isinstance(value, list):
        body = _list_table(value, format, compact.size, write_cell, compact16, stats)
        if body is not None:
            return _join([name, _measured(f"[{len(value)}]:\n"), body])
    scalar = _measured(_unicode(value)) if isinstance(value, str) and _bare(value) else compact
    fallback = _join([name, _VALUE_PREFIX, scalar])
    if not isinstance(value, dict):
        return fallback
    keys = _keys(value)
    rows = [value[key] for key in keys]
    if len(keys) < 2 or not all(_safe_id(key) and not _ENTRY.fullmatch(key) for key in keys) or not all(isinstance(row, dict) for row in rows):
        return fallback
    body = _table(cast(list[JsonObject], rows), format, keys, fallback.size, write_cell, compact16, stats)
    if body is None:
        return fallback
    keyed = _join([name, _measured(f"{{{len(keys)}}}:\n"), body])
    return keyed if keyed.size < fallback.size else fallback


def _plan_entry(name: _Text, value: JsonValue, remaining: int, format: FormatVersion, compact: dict[int, _Text],
                write_cell: Callable[[JsonValue], str], compact16: bool = False,
                stats: _Compact16Stats | None = None) -> tuple[_Text, _Text, _Text]:
    path = None
    if remaining > 0 and isinstance(value, dict) and value:
        fields: list[_Text] = []
        entries: list[_Text] = []
        for key in _keys(value):
            quoted = _quote(key)
            child_name = _join([name, _SLASH, _measured(key if _KEY.fullmatch(key) else quoted)])
            child_json, _, child_entry = _plan_entry(child_name, value[key], remaining - 1, format, compact, write_cell, compact16, stats)
            fields.append(_join([_measured(quoted + ":"), child_json]))
            entries.append(child_entry)
        json_text = _join([_OPEN_OBJECT, _join(fields, _COMMA), _CLOSE_OBJECT])
        path = _join(entries, _LF)
    else:
        cached = compact.get(id(value)) if isinstance(value, (dict, list)) else None
        json_text = cached if cached is not None else _measured(_json(value))
    if isinstance(value, (dict, list)):
        compact[id(value)] = json_text
    base = _entry_form(name, value, json_text, format, write_cell, compact16, stats)
    return json_text, base, path if path is not None and path.size < base.size else base


_RowRange: TypeAlias = tuple[int, int]


@dataclass(slots=True)
class _ChildRows:
    rows: list[JsonObject]
    groups: dict[int, _RowRange]


@dataclass(slots=True)
class _ChildColumn:
    groups: dict[int, _RowRange]
    table: _ChildTable


@dataclass(slots=True)
class _ChildGroup:
    heading: str
    position: int
    row_range: _RowRange
    table: _ChildTable


@dataclass(slots=True)
class _ChildTable:
    header: str
    rows: list[str]
    trim_trailing: bool
    children: list[_ChildTable]
    groups: dict[int, list[_ChildGroup]]


def _list_of_rows(value: JsonValue) -> TypeGuard[list[JsonObject]]:
    return isinstance(value, list) and bool(value) and all(isinstance(row, dict) for row in value)


def _collect_children(rows: list[JsonObject], depth: int, compact16: bool,
                      stats: _Compact16Stats | None, write_cell: Callable[[JsonValue], str]) -> dict[str, _ChildColumn]:
    candidates: dict[str, _ChildRows] = {}
    blocked: set[str] = set()
    for index, row in enumerate(rows):
        for key, value in row.items():
            field = _unicode(key)
            if value is not None and not isinstance(value, list):
                blocked.add(field)
            if field in blocked or not _list_of_rows(value):
                continue
            candidate = candidates.get(field)
            if candidate is None:
                candidate = _ChildRows([], {})
                candidates[field] = candidate
            start = len(candidate.rows)
            candidate.rows.extend(value)
            candidate.groups[index] = (start, len(candidate.rows))
    children: dict[str, _ChildColumn] = {}
    for field, candidate in candidates.items():
        if field in blocked:
            continue
        table = _plan_child_table(candidate.rows, [], depth + 1, compact16, stats, write_cell)
        if table is not None:
            children[field] = _ChildColumn(candidate.groups, table)
    return children


def _plan_child_table(rows: list[JsonObject], keys: list[str], depth: int, compact16: bool,
                      stats: _Compact16Stats | None, write_cell: Callable[[JsonValue], str]) -> _ChildTable | None:
    children = _collect_children(rows, depth, compact16, stats, write_cell) if depth < _MAX_CHILD_DEPTH else {}
    while depth > 0 or children:
        projected = rows
        if children:
            projected = [
                {key: 0 if (child := children.get(_unicode(key))) is not None and index in child.groups else value
                 for key, value in row.items()}
                for index, row in enumerate(rows)
            ]
        skip_mod = set(children.keys()) if children else None
        plan = _plan_table(projected, "1.4", keys, math.inf, write_cell, allow_singleton=depth > 0,
                           compact16=compact16, skip_modifier_fields=skip_mod, stats=stats)
        if plan is None:
            return None
        groups: dict[int, list[_ChildGroup]] = {}
        ordered: dict[str, _ChildTable] = {}
        headings = plan.headings
        for position in range(int(bool(keys)), len(headings)):
            if not children:
                break
            active_pos = plan.active_positions[position]
            if active_pos < 0:
                continue
            heading = headings[position]
            if heading.startswith('"'):
                if _quoted_end(heading) != len(heading):
                    continue
                field = _read_key(heading)
            elif "." not in heading and "=" not in heading and "~" not in heading and "+" not in heading:
                field = heading
            else:
                continue
            child = children.get(field)
            if child is None or not plan.break_rows.isdisjoint(child.groups):
                continue
            ordered[field] = child.table
            headings[position] += _CHILD_SUFFIX
            for index, row_range in child.groups.items():
                groups.setdefault(index, []).append(_ChildGroup(heading, active_pos, row_range, child.table))
        if len(ordered) == len(children):
            return _ChildTable(_table_header(headings, plan.named), plan.rows, plan.trim_trailing, list(ordered.values()), groups)
        # Columns that land in the named tail or on break rows keep their cells.
        children = {field: child for field, child in children.items() if field in ordered}
    return None


def _render_child_table(table: _ChildTable) -> str:
    lines: list[str] = []

    def write_headers(plan: _ChildTable, indent: str) -> None:
        lines.append(indent + plan.header)
        for child in plan.children:
            write_headers(child, indent + " ")

    def write_rows(plan: _ChildTable, row_range: _RowRange, indent: str) -> None:
        for index in range(*row_range):
            row = plan.rows[index]
            groups = plan.groups.get(index)
            if not groups:
                lines.append(indent + row)
                continue
            omitted = {group.position for group in groups}
            kept = [cell for position, cell in enumerate(row.split("\t")) if position not in omitted]
            if plan.trim_trailing:
                while kept and kept[-1] == "":
                    kept.pop()
            lines.append(indent + "\t".join(kept))
            for group in groups:
                if len(plan.children) > 1:
                    lines.append(indent + " " + _CHILD_TAG + group.heading)
                write_rows(group.table, group.row_range, indent + " ")

    write_headers(table, "")
    write_rows(table, (0, len(table.rows)), "")
    return "\n".join(lines)


def _child_table_candidate(root: JsonRoot, baseline: str, compact16: bool = False, *,
                           profile17: bool = False, javascript: bool = False,
                           write_cell: Callable[[JsonValue], str] = _cell) -> str:
    # Child planning must leave the root table's savings estimates independent.
    stats = _Compact16Stats(profile17=profile17, javascript=True) if javascript else None
    if isinstance(root, list):
        if len(root) < 2 or not _list_of_rows(root):
            return baseline
        table = _plan_child_table(root, [], 0, compact16, stats, write_cell)
        return baseline if table is None else f"[{len(root)}]\n{_render_child_table(table)}"
    if not root:
        return baseline
    # The 1.4 document has already settled the entry paths and keyed blocks.
    lines = baseline.split("\n")
    parts: list[str] = []
    normalized: dict[int, JsonObject] = {}
    index = 0
    while index < len(lines):
        line = lines[index]
        path, tail = _read_entry(line)
        list_count, keyed_count, _ = tail.groups()
        count = list_count or keyed_count
        next_entry = index + 1 if count is None else index + int(count) + 2
        entry: JsonValue = root
        for key in path:
            if not isinstance(entry, dict):
                break
            if key not in entry:
                if id(entry) not in normalized:
                    normalized[id(entry)] = {_unicode(raw): child for raw, child in entry.items()}
                entry = normalized[id(entry)]
            entry = entry[key]
        keys = _keys(entry) if keyed_count is not None and isinstance(entry, dict) else []
        rows = [entry[key] for key in keys] if keys and isinstance(entry, dict) else entry
        table = _plan_child_table(rows, keys, 0, compact16, stats, write_cell) if _list_of_rows(rows) and len(rows) >= 2 else None
        if table is None:
            parts.append("\n".join(lines[index:next_entry]))
        else:
            name = line[:tail.start()]
            size = f"{{{len(keys)}}}" if keys else f"[{len(table.rows)}]"
            parts.append(f"{name}{size}:\n{_render_child_table(table)}")
        index = next_entry
    return "\n".join(parts)


def _encode_validated(root: JsonRoot, format: FormatVersion) -> str:
    if format == "1.7":
        return _format17.encode17(root)
    if format not in ("1.5", "1.6"):
        return _encode_legacy(root, format)
    if format == "1.5":
        base14 = _encode_legacy(root, "1.4")
        child15 = _child_table_candidate(root, base14)
        if child15 != base14 and utf8_bytes(base14) - utf8_bytes(child15) >= _MIN_CHILD_SAVINGS_BYTES:
            return child15
        return base14
    return _encode_compact(root)


def _encode_compact(root: JsonRoot, *, profile17: bool = False, javascript: bool = False) -> str:
    javascript = javascript or profile17
    stats = _Compact16Stats(profile17=profile17, javascript=javascript)
    write_cell = _cell17 if javascript else _cell
    base16 = _encode_legacy(root, "1.4", True, stats, write_scalar=write_cell)
    child16 = _child_table_candidate(root, base16, True, profile17=profile17, javascript=javascript, write_cell=write_cell)
    used_child16 = child16 != base16 and utf8_bytes(base16) - utf8_bytes(child16) >= _MIN_CHILD_SAVINGS_BYTES
    text16 = child16 if used_child16 else base16
    if not stats.used16 and not used_child16:
        return text16
    if stats.saved_bytes >= _MIN_COMPACT_SAVINGS_BYTES * 2 and not used_child16:
        return text16
    base14 = _encode_legacy(root, "1.4", write_scalar=write_cell)
    child15 = _child_table_candidate(root, base14, write_cell=write_cell)
    text15 = child15 if child15 != base14 and utf8_bytes(base14) - utf8_bytes(child15) >= _MIN_CHILD_SAVINGS_BYTES else base14
    return text16 if utf8_bytes(text15) - utf8_bytes(text16) >= _MIN_COMPACT_SAVINGS_BYTES else text15


class _UnsetType:
    def __repr__(self) -> str:
        return "<unset>"


_UNSET: Final = _UnsetType()


def _target_format(format: object, profile: object) -> FormatVersion:
    if format is not _UNSET and profile is not _UNSET:
        raise TypeError("Pass either format or profile, not both.")
    if profile is not _UNSET and (not isinstance(profile, str) or profile not in ("compact", "readable")):
        raise TypeError('profile must be "compact" or "readable".')
    if format is _UNSET:
        format = "1.5" if profile == "readable" else "1.7"
    elif not isinstance(format, str) or format not in ("1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"):
        raise TypeError('format must be "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6" or "1.7".')
    return cast(FormatVersion, format)


@overload
def static_rules() -> str: ...


@overload
def static_rules(*, format: FormatVersion) -> str: ...


@overload
def static_rules(*, profile: EncodeProfile) -> str: ...


def static_rules(*, format: object = _UNSET, profile: object = _UNSET) -> str:
    """Return reusable reading rules for the selected encoder options."""
    target = _target_format(format, profile)
    if target == "1.5":
        return RULES + " " + _legacy_rules({"child", "childTag"})
    if target not in ("1.6", "1.7"):
        return RULES
    latest = target == "1.7"
    inventory = [*_FITTED_RULES, *_format17._ADDED_RULES] if latest else _FITTED_RULES
    overrides = {
        **(_format17._CHANGED_RULES if latest else {}),
        "empty": "Blank cells mean absent, except under col=v, where they mean v (or p+v+s under col~p*s=v).",
        "breakRow": "A break row whose cells are all name=value lists all its fields by name.",
        "dict": "In a document starting with @dict, @dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^.",
    }
    return " ".join(overrides.get(key, sentence) for key, sentence in inventory
                    if key != "defaultCol" and not (latest and key == "json"))


@overload
def encode(value: JsonInputRoot) -> str: ...


@overload
def encode(value: JsonInputRoot, *, format: FormatVersion) -> str: ...


@overload
def encode(value: JsonInputRoot, *, profile: EncodeProfile) -> str: ...


def encode(value: JsonInputRoot, *, format: object = _UNSET, profile: object = _UNSET) -> str:
    """Encode a JSON object or list. Invalid data raises TypeError.

    The read-only sequence and mapping types let type checkers accept narrower
    list and dict types. Every runtime container must be a built-in list or dict.
    Tuples, other sequences, other mappings and container subclasses raise TypeError.

    Choose a profile ("compact" or "readable") or pin a format.
    Format "1.7" (default) adds inline bare framing, ISO-8601 digit packing,
    a document dictionary, majority-only defaults and token-aware candidate selection.
    Format "1.6" adds column constants, sequences, templates, defaults and
    nullable flattening. Format "1.5" adds child tables. Format "1.4" adds break rows
    and labels shared and numeric columns after the first. Format "1.3" adds sparse
    positional columns. Format "1.2" adds path entries. Format "1.1" uses named cells.
    Format "1.0" uses empty cells. All eight versions decode.

    Numbers use JavaScript binary64 semantics. Integers must be exactly
    representable as binary64; negative zero and non-finite values fail.
    """
    format = _target_format(format, profile)
    _validate(value)
    # Validation restricts the read-only input interface to JSON's concrete
    # built-in containers. The decoder always returns those concrete types.
    root = cast(JsonRoot, value)
    if not isinstance(root, (list, dict)):
        raise TypeError("Terset requires a root object or array.")
    return _encode_validated(root, format)


class EncodedWithRules(NamedTuple):
    """The text encode() writes and the rules rules_for() returns for it."""

    text: str
    rules: str


@overload
def encode_with_rules(value: JsonInputRoot) -> EncodedWithRules: ...


@overload
def encode_with_rules(value: JsonInputRoot, *, format: FormatVersion) -> EncodedWithRules: ...


@overload
def encode_with_rules(value: JsonInputRoot, *, profile: EncodeProfile) -> EncodedWithRules: ...


def encode_with_rules(value: JsonInputRoot, *, format: object = _UNSET, profile: object = _UNSET) -> EncodedWithRules:
    """Encode once and return ``(text, rules)``.

    Equal to ``(encode(value, ...), rules_for(text))`` without decoding the
    text again or re-encoding it for the canonical check. Takes the same
    options and raises the same errors as encode().
    """
    format = _target_format(format, profile)
    _validate(value)
    root = cast(JsonRoot, value)
    if not isinstance(root, (list, dict)):
        raise TypeError("Terset requires a root object or array.")
    # Format 1.7 prices every candidate with its rules, so the winner's are kept.
    if format == "1.7":
        return EncodedWithRules(*_format17.encode17_with_rules(root))
    # Older formats only need the features their own output uses.
    text = _encode_validated(root, format)
    features: set[str] = set()
    _read_document(text, features)
    return EncodedWithRules(text, _legacy_rules(features))


def _encode_legacy(root: JsonRoot, format: FormatVersion, compact16: bool = False,
                   stats: _Compact16Stats | None = None, *, write_scalar: Callable[[JsonValue], str] = _cell) -> str:
    if isinstance(root, list):
        table = _list_table(root, format, write_cell=write_scalar, compact16=compact16, stats=stats)
        return f"[{len(root)}]\n{_render(table)}" if table is not None else _json(root)
    if not isinstance(root, dict):
        raise TypeError("Terset requires a root object or array.")
    if not root:
        return "{}"
    if format in ("1.0", "1.1"):
        return "\n".join(_render(_entry_form(_measured(_key(key)), root[key], _measured(_json(root[key])), format, _cell))
                         for key in _keys(root))
    compact: dict[int, _Text] = {}

    def write_cell(child: JsonValue) -> str:
        if not isinstance(child, (dict, list)):
            return write_scalar(child)
        json_text = compact.get(id(child))
        if json_text is None:
            json_text = _measured(_json(child))
            compact[id(child)] = json_text
        text = _render(json_text)
        json_text.parts = text
        return text

    plans = [_plan_entry(_measured(_key(key)), root[key], _MAX_ENTRY_SEGMENTS - 1, format, compact, write_cell, compact16, stats)
             for key in _keys(root)]
    # Both candidates use the same line breaks between root entries.
    savings = sum(base.size - entry.size for _, base, entry in plans)
    use_paths = savings >= _MIN_PATH_SAVINGS_BYTES
    return "\n".join(_render(entry if use_paths else base) for _, base, entry in plans)


def _pairs(pairs: list[tuple[str, JsonValue]]) -> JsonObject:
    result: JsonObject = {}
    for key, value in pairs:
        _set(result, key, value)
    return result


def _parse_integer(text: str) -> int | float:
    if text == "-0":
        return -0.0
    # All integers through 2**53 are exactly representable by binary64.
    # Longer tokens still follow JavaScript's binary64 rounding.
    if len(text.lstrip("-")) <= 16:
        value = int(text)
        if abs(value) <= 2**53:
            return value
    return float(text)


def _reject_constant(text: str) -> JsonValue:
    raise json.JSONDecodeError("Invalid JSON constant: " + text, text, 0)


def _parse(text: str, *, path_entry: bool = False) -> JsonValue:
    try:
        # Like JavaScript, let the whole-document comparison reject a
        # duplicate JSON key inside a path entry as noncanonical.
        value = cast(JsonValue, json.loads(text, parse_int=_parse_integer, parse_float=float,
                                        parse_constant=_reject_constant, object_pairs_hook=None if path_entry else _pairs))
        _validate(value)
    except (ValueError, TypeError, RecursionError) as error:
        raise ValueError("Invalid JSON cell: " + str(error)) from error
    return value


def _read_cell(text: str, *, path_entry: bool = False, depth: int = 0,
               features: set[str] | None = None) -> JsonValue:
    if not text:
        raise ValueError("Empty values are allowed only as absent table cells.")
    if text[0] in '\"{[' or text in {"true", "false", "null"} or _NUMBER.fullmatch(text):
        try:
            return _parse(text, path_entry=path_entry)
        except ValueError as error:
            if text[0] not in "{[" or not isinstance(error.__cause__, json.JSONDecodeError):
                raise
            return _format17.read_inline(text, depth, features)
    if not _bare(text):
        raise ValueError("Invalid bare text.")
    return text


def _read_key(text: str) -> str:
    if _KEY.fullmatch(text):
        return text
    if not text.startswith('"'):
        raise ValueError("Invalid field name.")
    value = _parse(text)
    if not isinstance(value, str):
        raise ValueError("Invalid field name.")
    return value


def _set(target: JsonObject, key: str, value: JsonValue) -> None:
    if key in target:
        raise ValueError("Duplicate key " + key + ".")
    target[key] = value


def _set_path(target: JsonObject, path: list[str], value: JsonValue) -> None:
    if not path:
        raise ValueError("Empty column path.")
    for index, key in enumerate(path):
        if index == len(path) - 1:
            _set(target, key, value)
            return
        if key not in target:
            _set(target, key, {})
        nested = target[key]
        if not isinstance(nested, dict):
            raise ValueError("Conflicting column paths.")
        target = nested


def _set_entry_path(target: JsonObject, path: list[str], value: JsonValue, parents: set[int]) -> None:
    for key in path[:-1]:
        if key not in target:
            child: JsonObject = {}
            _set(target, key, child)
            parents.add(id(child))
        nested = target[key]
        if not isinstance(nested, dict) or id(nested) not in parents:
            raise ValueError("Duplicate or conflicting entry path.")
        target = nested
    key = path[-1]
    if key in target and (len(path) > 1 or id(target[key]) in parents):
        raise ValueError("Duplicate or conflicting entry path.")
    _set(target, key, value)


def _quoted_end(text: str, start: int = 0) -> int:
    """Index just past the closing quote of a leading quoted key, or -1."""
    end = start + 1
    while end < len(text) and text[end] != '"':
        if text[end] == "\\":
            end += 1
            if end == len(text) or text[end] in "\n\r  ":
                return -1
        end += 1
    return -1 if end == len(text) else end + 1


def _read_entry(text: str) -> tuple[list[str], re.Match[str]]:
    keys: list[str] = []
    start = 0
    while True:
        if text[start:start + 1] == '"':
            end = _quoted_end(text, start)
        else:
            match = _ENTRY_KEY.match(text, start)
            end = match.end() if match is not None else -1
        if end <= start:
            raise ValueError("Expected root field.")
        keys.append(text[start:end])
        if text[end:end + 1] != "/":
            tail = _ENTRY_TAIL.match(text, end)
            if tail is None:
                raise ValueError("Expected root field.")
            return [_read_key(key) for key in keys], tail
        if len(keys) == _MAX_ENTRY_SEGMENTS:
            raise ValueError("Maximum entry path is 8 segments.")
        start = end + 1


def _note_cell(raw: str, features: set[str] | None) -> None:
    if features is None:
        return
    if not raw:
        features.add("empty")
    elif raw.startswith('"'):
        features.add("quoted")
    elif raw.startswith(("{", "[")):
        features.add("json")


def _read_named_cell(text: str) -> tuple[str, str]:
    """Split a name=value cell. The name is one field: bare, or a JSON string."""
    if text.startswith('"'):
        end = _quoted_end(text)
        if end < 0:
            raise ValueError("Invalid field name.")
    else:
        end = text.find("=")
        if end < 0:
            raise ValueError("Expected name=value cell.")
        if not _segment(text[:end]):
            raise ValueError("Invalid field name.")
    if text[end:end + 1] != "=":
        raise ValueError("Expected name=value cell.")
    return _read_key(text[:end]), text[end + 1:]


def _read_named_fields(cells: list[str], row: JsonObject, features: set[str] | None, row_depth: int) -> None:
    for cell in cells:
        key, raw = _read_named_cell(cell)
        _note_cell(raw, features)
        _set(row, key, _read_cell(raw, path_entry=row_depth > 2, depth=row_depth + 1, features=features))


def _clone_json(value: JsonValue) -> JsonValue:
    if isinstance(value, list):
        items: list[JsonValue] = []
        for item in value:
            items.append(_clone_json(item))
        return items
    if isinstance(value, dict):
        fields: JsonObject = {}
        for key, child in value.items():
            fields[key] = _clone_json(child)
        return fields
    return value


def _is_child_column_heading(heading: str) -> bool:
    if not heading.endswith(_CHILD_SUFFIX):
        return False
    name = heading[:-len(_CHILD_SUFFIX)]
    if name.startswith('"'):
        return _quoted_end(name) == len(name)
    return "=" not in name and "+" not in name and "~" not in name and "?." not in name


def _has_child_heading(header: str) -> bool:
    if _CHILD_SUFFIX not in header:
        return False
    return any(_is_child_column_heading(part) for part in header.split("\t"))


def _read_table(lines: list[str], start: int, count: int, keyed: bool, row_depth: int,
                features: set[str] | None = None, compact_flag: list[bool] | None = None) -> JsonRoot:
    if start >= len(lines):
        raise ValueError("Missing table header.")
    fields = lines[start].split("\t")
    if keyed and fields.pop(0) != "@key":
        raise ValueError("Missing @key marker.")
    named = bool(fields) and fields[-1] == _NAMED_MARKER
    if named:
        fields.pop()
    if not fields and not named:
        raise ValueError("Missing table fields.")
    path_entry = row_depth > 2
    parsed_headers = []
    for field in fields:
        parsed = parse_header_cell(
            field, _quoted_end, _read_key, _segment,
            lambda raw: _read_cell(raw, path_entry=path_entry, depth=row_depth + 1),
            _safe_id, _unicode,
        )
        if len(parsed.path) > _MAX_HEADER_SEGMENTS:
            raise ValueError("Maximum header path is 8 segments.")
        if row_depth + len(parsed.path) > _MAX_JSON_DEPTH:
            raise ValueError(_DEPTH_ERROR)
        parsed_headers.append(parsed)
    paths = [p.path for p in parsed_headers]
    has_mod = False
    for p in parsed_headers:
        if p.nullable_parent_depth >= 0:
            has_mod = True
            if features is not None:
                features.add("nullableNested")
        kind = p.modifier.kind
        if kind != "none":
            has_mod = True
            if features is not None:
                if kind == "const":
                    features.add("constCol")
                elif kind in ("seqInt", "seqStr", "seqIso"):
                    features.add("seqCol")
                elif kind == "template":
                    features.add("templateCol")
                    features.add("templateOne" if p.modifier.mid is None else "templateMid")
                    if p.modifier.default_raw is not None:
                        features.add("defaultCol")
                else:
                    features.add("iso" if kind == "iso" else "defaultCol")
    if has_mod and compact_flag is not None:
        compact_flag[0] = True
    if features is not None:
        features.add("table")
        if named:
            features.add("named")
        if keyed:
            features.add("keyed")
        if any(len(path) > 1 for path in paths):
            features.add("nested")
    trie: _HeaderTrie = {}
    for path in paths:
        node = trie
        for position, segment in enumerate(path):
            if position == len(path) - 1:
                if segment in node:
                    raise ValueError("Duplicate or conflicting header.")
                node[segment] = None
            elif segment in node:
                child = node[segment]
                if child is None:
                    raise ValueError("Duplicate or conflicting header.")
                node = child
            else:
                child = {}
                node[segment] = child
                node = child
    ids = not keyed and bool(fields) and fields[0] == "id"
    if ids and features is not None:
        features.add("id")
    if start + 1 + count > len(lines):
        raise ValueError("Row count mismatch.")
    active_count = sum(0 if is_hoisted(p.modifier) else 1 for p in parsed_headers)
    breaks: dict[int, JsonObject] = {}
    if named and not keyed and not has_mod and len(fields) > 1:
        for index in range(count):
            line = lines[start + 1 + index]
            if line.count("\t") >= len(fields) - 1:
                continue
            named_row: JsonObject = {}
            _read_named_fields(line.split("\t"), named_row, features, row_depth)
            breaks[index] = named_row
    prefixes = [field + "=" for field in fields] if breaks else []
    # A break row leaves header columns out, so it also states that missing cells mean absent.
    if breaks and features is not None:
        features.add("empty")
        features.add("breakRow")
    result: JsonRoot = {} if keyed else []
    expected = active_count + int(keyed)
    allow_trim = has_mod and not named
    for index in range(count):
        break_row = breaks.get(index)
        if break_row is not None and isinstance(result, list):
            result.append(break_row)
            continue
        line = lines[start + 1 + index]
        # A named list row with no positional columns and no fields, or an all-hoisted 1.6 row, is empty.
        if ((named and active_count == 0 and not keyed) or (allow_trim and active_count == 0 and not keyed)) and line == "":
            cells: list[str] = []
        elif allow_trim and line == "":
            cells = []
        else:
            cells = line.split("\t")
        if allow_trim:
            if len(cells) > expected:
                raise ValueError("Wrong cell count.")
            if len(cells) < expected:
                cells.extend([""] * (expected - len(cells)))
        elif len(cells) < expected if named else len(cells) != expected:
            raise ValueError("Wrong cell count.")
        entry_key = cells.pop(0) if keyed else None
        row: JsonObject = {}
        active_idx = 0
        for column, parsed in enumerate(parsed_headers):
            mod = parsed.modifier
            if mod.kind == "const":
                _set_path(row, parsed.path, _clone_json(mod.value))
                continue
            if mod.kind in ("seqInt", "seqStr", "seqIso"):
                _set_path(row, parsed.path, generate_sequence_value(mod, index))
                continue
            raw = cells[active_idx]
            active_idx += 1
            if not raw:
                if mod.kind == "default":
                    _set_path(row, parsed.path, _clone_json(mod.value))
                    continue
                if mod.kind == "template" and mod.default_inner is not None:
                    _set_path(row, parsed.path, apply_template(mod, mod.default_inner))
                    continue
                if column == 0 and ids:
                    raise ValueError("Missing string id.")
                _note_cell(raw, features)
                continue
            if mod.kind == "template":
                if features is not None and raw.startswith('"'):
                    features.add("quoted")
                inner = decode_template_inner(raw, _safe_id, _unicode)
                _set_path(row, parsed.path, apply_template(mod, inner))
                continue
            if mod.kind == "iso":
                _set_path(row, parsed.path, expand_iso(mod.mask, mod.slots, raw))
                continue
            cell_depth = row_depth + len(parsed.path)
            if mod.kind == "default":
                _note_cell(raw, features)
                _set_path(row, parsed.path, _read_cell(raw, path_entry=path_entry, depth=cell_depth, features=features))
                continue
            if parsed.nullable_parent_depth >= 0 and raw == "null":
                _set_path(row, parsed.path[:parsed.nullable_parent_depth + 1], None)
                continue
            # Re-encoding checks which columns require labels once values are known.
            if prefixes and raw.startswith(prefixes[column]):
                if column == 0:
                    raise ValueError("Unexpected label in first column.")
                raw = raw[len(prefixes[column]):]
                if features is not None:
                    features.add("labeledCell")
            if not (column == 0 and ids):
                _note_cell(raw, features)
            value = raw if column == 0 and ids else _read_cell(raw, path_entry=path_entry, depth=cell_depth, features=features)
            _set_path(row, parsed.path, value)
        _read_named_fields(cells[active_count:], row, features, row_depth)
        if isinstance(result, list):
            result.append(row)
        else:
            if entry_key is None or not _safe_id(entry_key) or _ENTRY.fullmatch(entry_key):
                raise ValueError("Invalid entry key.")
            _set(result, entry_key, row)
    return result


@dataclass(slots=True)
class _ReadChildColumn:
    position: int
    field: str
    table: _ReadChildTable
    groups: dict[int, _RowRange]


@dataclass(slots=True)
class _ReadChildTable:
    lines: list[str]
    keyed: bool
    row_depth: int
    width: int
    trimmed: bool
    children: dict[str, _ReadChildColumn]


def _read_child_table(lines: list[str], start: int, count: int, keyed: bool, row_depth: int,
                      features: set[str] | None, compact_flag: list[bool] | None = None) -> tuple[JsonRoot, int]:
    if count > len(lines) - start - 1:
        raise ValueError("Row count mismatch.")
    cursor = start

    def indent() -> int:
        if cursor >= len(lines):
            return -1
        line = lines[cursor]
        return len(line) - len(line.lstrip(" "))

    def take(depth: int) -> str:
        nonlocal cursor
        if indent() != depth:
            raise ValueError("Wrong child indentation or row count.")
        line = lines[cursor][depth:]
        cursor += 1
        return line

    def read_header(depth: int, keyed: bool, row_depth: int) -> _ReadChildTable:
        if depth > _MAX_CHILD_DEPTH:
            raise ValueError("Too many child levels.")
        headings = take(depth).split("\t")
        named = bool(headings) and headings[-1] == _NAMED_MARKER
        pos_count = len(headings) - int(named)
        children: dict[str, _ReadChildColumn] = {}
        active_pos = 0
        has_mod = False
        for position in range(pos_count):
            heading = headings[position]
            if keyed and position == 0:
                active_pos += 1
                continue
            if _is_child_column_heading(heading):
                name = heading[:-len(_CHILD_SUFFIX)]
                if not name.startswith('"') and not _segment(name):
                    raise ValueError("Invalid child heading.")
                if name in children:
                    raise ValueError("Duplicate or conflicting header.")
                headings[position] = name
                field = _read_key(name)
                children[name] = _ReadChildColumn(active_pos, field, read_header(depth + 1, False, row_depth + 2), {})
                active_pos += 1
                continue
            if has_header_modifier(heading, _quoted_end):
                has_mod = True
            if not is_hoisted_heading(heading, _quoted_end):
                active_pos += 1
        return _ReadChildTable(["\t".join(headings)], keyed, row_depth, active_pos, has_mod and not named, children)

    def read_row(table: _ReadChildTable, depth: int) -> None:
        raw = take(depth)
        omitted: set[int] = set()
        prior = -1
        index = len(table.lines) - 1
        while indent() == depth + 1:
            if len(table.children) > 1:
                tag = take(depth + 1)
                child = table.children.get(tag[len(_CHILD_TAG):]) if tag.startswith(_CHILD_TAG) else None
                if child is None or child.position <= prior:
                    raise ValueError("Invalid child group tag or order.")
                if features is not None:
                    features.add("childTag")
            else:
                child = next(iter(table.children.values()), None)
                if child is None:
                    raise ValueError("Unexpected child rows.")
            start = len(child.table.lines) - 1
            while indent() == depth + 1 and not lines[cursor].startswith(_CHILD_TAG, depth + 1):
                read_row(child.table, depth + 1)
            end = len(child.table.lines) - 1
            if start == end:
                raise ValueError("Empty child group.")
            child.groups[index] = (start, end)
            omitted.add(child.position)
            prior = child.position
        if indent() > depth + 1:
            raise ValueError("Wrong child indentation or row count.")
        if not omitted:
            table.lines.append(raw)
            return
        # Restore positions in one pass, even when a row omits many cells.
        cells = [] if raw == "" and (len(omitted) == table.width or table.trimmed) else raw.split("\t")
        restored: list[str] = []
        cell_idx = 0
        total_positions = max(table.width, len(cells) + len(omitted)) if table.trimmed else len(cells) + len(omitted)
        for position in range(total_positions):
            if position in omitted:
                restored.append("0")
            elif cell_idx < len(cells):
                restored.append(cells[cell_idx])
                cell_idx += 1
            else:
                restored.append("")
        if cell_idx != len(cells):
            raise ValueError("Wrong cell count.")
        if table.trimmed:
            while restored and restored[-1] == "":
                restored.pop()
        table.lines.append("\t".join(restored))

    def materialize(table: _ReadChildTable) -> JsonRoot:
        value = _read_table(table.lines, 0, len(table.lines) - 1, table.keyed, table.row_depth, features, compact_flag)
        rows = value if isinstance(value, list) else [value[key] for key in _keys(value)]
        for child in table.children.values():
            if not child.groups:
                raise ValueError("Missing child rows.")
            values = materialize(child.table)
            if not isinstance(values, list):
                raise ValueError("Expected child rows.")
            for index, (start, end) in child.groups.items():
                row = rows[index]
                if not isinstance(row, dict) or type(row.get(child.field)) is not int or row[child.field] != 0:
                    raise ValueError("Missing child cell.")
                row[child.field] = values[start:end]
        return value

    table = read_header(0, keyed, row_depth)
    for _ in range(count):
        read_row(table, 0)
    if indent() > 0:
        raise ValueError("Wrong child indentation or row count.")
    return materialize(table), cursor


def _read_count(text: str) -> int:
    # Bound the digit length before int conversion, including adversarial input.
    if len(text) > 16 or not text.isascii() or not text.isdigit():
        raise ValueError("Invalid table count.")
    count = int(text)
    if count < 2 or count > 9007199254740991:
        raise ValueError("Invalid table count.")
    return count


def decode(text: str) -> JsonRoot:
    """Decode canonical text. Invalid text raises ValueError.

    Integer tokens within [-2**53, 2**53] become ints. Other numbers are floats.
    Wrong argument types raise TypeError.
    """
    return _read_any_version(text, set())[0]


@dataclass(slots=True)
class _DocumentExtensions:
    paths: bool
    children: bool
    compact: bool


def _is_legacy_canonical(text: str, value: JsonRoot, extensions: _DocumentExtensions) -> bool:
    return _legacy_canonical(text, value, extensions) or _legacy_canonical(text, value, extensions, javascript=True)


def _read_any_version(text: str, features: set[str]) -> tuple[JsonRoot, bool]:
    if not isinstance(text, str):
        raise TypeError("Expected Terset text.")
    try:
        value, extensions = _read_document(_format17._document_body(text, features), features)
        v17 = _has_17_features(features) or not _is_legacy_canonical(text, value, extensions)
        if v17 and _format17.encode17(value) != text:
            raise ValueError("Noncanonical Terset text.")
    except (TypeError, OverflowError, RecursionError) as error:
        raise ValueError(str(error)) from error
    return value, v17


def _has_17_features(features: set[str]) -> bool:
    return not features.isdisjoint(("dict", "inline", "iso"))


def _document_rules(text: str, value: JsonRoot, features: set[str], extensions: _DocumentExtensions) -> str:
    if _has_17_features(features) or not _is_legacy_canonical(text, value, extensions):
        return _format17.rules17(features)
    return _legacy_rules(features)


def _read_document(text: str, features: set[str]) -> tuple[JsonRoot, _DocumentExtensions]:
    lines = text.split("\n")
    root_count = re.fullmatch(r"\[([0-9]+)\]", lines[0]) if len(lines) > 1 else None
    result: JsonRoot
    has_paths = False
    has_children = False
    compact_flag = [False]

    def read_block(start: int, count: int, keyed: bool, row_depth: int) -> tuple[JsonRoot, int]:
        nonlocal has_children
        if start >= len(lines) or not _has_child_heading(lines[start]):
            return _read_table(lines, start, count, keyed, row_depth, features, compact_flag), start + count + 1
        has_children = True
        if features is not None:
            features.add("child")
        return _read_child_table(lines, start, count, keyed, row_depth, features, compact_flag)

    if root_count:
        count = _read_count(root_count[1])
        result, end = read_block(1, count, False, 1)
        if len(lines) != end:
            raise ValueError("Row count mismatch.")
    elif text == "{}":
        result = {}
    elif text.startswith("["):
        parsed = _read_cell(text, features=features)
        if not isinstance(parsed, list):
            raise ValueError("Expected a JSON array.")
        result = parsed
    else:
        result = {}
        parents: set[int] = set()
        index = 0
        while index < len(lines):
            path, tail = _read_entry(lines[index])
            index += 1
            if len(path) > 1:
                has_paths = True
                if features is not None:
                    features.add("path")
            list_count, keyed_count, rest = tail.groups()
            count_text = list_count if list_count is not None else keyed_count
            entry: JsonValue
            if count_text is not None:
                if rest != "":
                    raise ValueError("Expected a table header.")
                count = _read_count(count_text)
                entry, index = read_block(index, count, keyed_count is not None, len(path) + 1)
            else:
                if not rest.startswith(" "):
                    raise ValueError("Expected scalar field.")
                if features is not None and rest[1:].startswith('"'):
                    features.add("quoted")
                entry = _read_cell(rest[1:], path_entry=len(path) > 1, depth=len(path), features=features)
            _set_entry_path(result, path, entry, parents)
    _validate(result)
    return result, _DocumentExtensions(has_paths, has_children, compact_flag[0])


def _legacy_canonical(text: str, value: JsonRoot, extensions: _DocumentExtensions, *,
                      javascript: bool = False) -> bool:
    # Whole-document comparison also detects interleaved paths and versions.
    if extensions.compact:
        return _encode_compact(value, javascript=javascript) == text
    if extensions.children:
        return _encode_validated(value, "1.5") == text or _encode_compact(value, javascript=javascript) == text
    return (
        _encode_validated(value, "1.4") == text
        or _encode_compact(value, javascript=javascript) == text
        or _encode_validated(value, "1.3") == text
        or (
            _encode_validated(value, "1.2") == text if extensions.paths else
            _encode_validated(value, "1.1") == text or _encode_validated(value, "1.0") == text
        )
    )
