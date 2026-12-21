"""Format 1.7 inline syntax, dictionaries and candidate selection."""

from __future__ import annotations

from functools import lru_cache
import json
import re
import unicodedata
from collections.abc import Iterator

from . import _terset as core
from ._compact_table import is_hoisted, parse_header_cell
from ._format17_unicode import ADDITIONAL_LETTERS, ADDITIONAL_NUMBERS, utf16_key, utf16_len

DICT_PREFIX = "@dict "
_INDEX = "0123456789abcdefghijklmnopqrstuvwxyz"
_JOINERS = "-./:@"
_STOP = re.compile(r'[,:{}\[\]"\\]')
_JSON_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][-+]?[0-9]+)?")
_MIN_TERM = 5
_MAX_TERM = 256
_MIN_USES = 3
_MARKER_TOKENS = 2

_CHANGED_RULES = {
    "nested": "Header a.b is nested field b inside object a, not a field named a.b.",
    "templateCol": "col~p*s writes each cell as p+cell+s.",
    "defaultCol": "col=v gives blank cells the value v.",
}
_ADDED_RULES = [
    ("templateMid", "col~p*m*s splits a cell at | and writes p+left+m+right+s."),
    ("iso", "col@mask fills each # in mask with the cell's next digit."),
    ("inline", "Unquoted words in {} and [] are strings; true, false, null and numbers keep their types."),
    ("dict", "@dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^."),
]
_BLANK_WITH_DEFAULT = "Blank cells mean absent, except under col=v, where they mean v."


def rules17(features: set[str]) -> str:
    mixed_blank = {"empty", "defaultCol"} <= features
    sentences: list[str] = []
    for feature, sentence in (*core._FITTED_RULES, *_ADDED_RULES):
        if feature not in features or (feature == "templateCol" and "templateOne" not in features):
            continue
        if feature == "json" and "inline" in features:
            continue
        if mixed_blank and feature == "empty":
            sentences.append(_BLANK_WITH_DEFAULT)
        elif not (mixed_blank and feature == "defaultCol"):
            sentences.append(_CHANGED_RULES.get(feature, sentence))
    return " ".join(sentences)


@lru_cache(maxsize=4096)
def _group(ch: str) -> str:
    if ch in core._WHITESPACE:
        return "space"
    category = unicodedata.category(ch)[0]
    if category in ("L", "N"):
        return category
    if ADDITIONAL_LETTERS.fullmatch(ch):
        return "L"
    if ADDITIONAL_NUMBERS.fullmatch(ch):
        return "N"
    return "symbol"


def estimate_tokens(text: str) -> int:
    """Estimate tokens by letter runs, number triples, symbol runs and whitespace."""
    quarters = 0
    start = 0
    size = len(text)
    while start < size:
        # The non-whitespace alternatives each greedily take one ASCII space.
        if text[start] == " " and start + 1 < size and _group(text[start + 1]) != "space":
            start += 1
        group = _group(text[start])
        limit = min(start + 3, size) if group == "N" else size
        end = start + 1
        while end < limit and _group(text[end]) == group:
            end += 1
        if group == "L":
            quarters += 4 * ((utf16_len(text[start:end]) + 6) // 7)
        elif group == "symbol":
            length = utf16_len(text[start:end])
            quarters += 4 if length <= 2 else length + 2
        else:
            quarters += 4
        start = end
    return (quarters + 3) // 4


def _segment_terms(cell: str) -> Iterator[str]:
    def component_end(start: int) -> int:
        end = start
        while end < len(cell) and (cell[end] == "_" or _group(cell[end]) in ("L", "N")):
            end += 1
        return end

    start = 0
    while start < len(cell):
        end = component_end(start)
        if end == start:
            start += 1
            continue
        parts = [(start, end)]
        while end + 1 < len(cell) and cell[end] in _JOINERS:
            next_end = component_end(end + 1)
            if next_end == end + 1:
                break
            parts.append((end + 1, next_end))
            end = next_end
        yield cell[start:end]
        for index, (left, _) in enumerate(parts):
            for _, right in parts[index:index + 4]:
                yield cell[left:right]
        start = end


def _candidate_terms(text: str) -> list[str]:
    frequencies: dict[str, int] = {}
    for cell in re.split(r"[\n\t]", text):
        found = set(_segment_terms(cell))
        found.add(cell)
        for term in found:
            if _MIN_TERM <= utf16_len(term) <= _MAX_TERM and "^" not in term:
                frequencies[term] = frequencies.get(term, 0) + 1
    scored = []
    for term, uses in frequencies.items():
        if uses >= _MIN_USES:
            gain = uses * (estimate_tokens(term) - _MARKER_TOKENS) - estimate_tokens(core._quote(term)) - 1
            if gain > 0:
                scored.append((-gain, utf16_key(term), term))
    return [term for _, _, term in sorted(scored)]


def _substitute(text: str, terms: list[str]) -> str:
    ordered = sorted(terms, key=lambda term: (-utf16_len(term), utf16_key(term)))
    pattern = re.compile("|".join(re.escape(term) for term in ordered) + r"|\^")
    used: dict[str, int] = {}

    def replace(match: re.Match[str]) -> str:
        term = match[0]
        if term == "^":
            return "^^"
        return "^" + _INDEX[used.setdefault(term, len(used))]

    body = pattern.sub(replace, text)
    return DICT_PREFIX + core._json(list(used)) + "\n" + body


def _dict_candidates(text: str) -> Iterator[str]:
    terms = _candidate_terms(text)
    if terms:
        for size in dict.fromkeys(min(size, len(terms)) for size in (1, 4, 8, 16, len(_INDEX))):
            yield _substitute(text, terms[:size])


def expand_dict(text: str) -> str:
    header, separator, body = text.partition("\n")
    if not separator:
        raise ValueError("Missing dictionary body.")
    terms = core._parse(header[len(DICT_PREFIX):])
    if not isinstance(terms, list) or not 0 < len(terms) <= len(_INDEX):
        raise ValueError("Invalid dictionary.")
    for term in terms:
        if not isinstance(term, str) or not _MIN_TERM <= utf16_len(term) <= _MAX_TERM or any(
            ch in term for ch in "^\t\n"
        ):
            raise ValueError("Invalid dictionary entry.")

    def replace(match: re.Match[str]) -> str:
        marker = match[0]
        if marker == "^^":
            return "^"
        if len(marker) == 2:
            index = _INDEX.index(marker[1])
            if index < len(terms):
                term = terms[index]
                assert isinstance(term, str)
                return term
        raise ValueError("Invalid dictionary reference.")

    return re.sub(r"\^(?:\^|[0-9a-z])?", replace, body)


def _inline_word(text: str) -> str:
    return core._unicode(text) if core._bare(text) and not _STOP.search(text) else core._quote(text)


def inline_text(value: core.JsonValue) -> str:
    return core._json(value, quote=_inline_word)


def read_inline(text: str, depth: int, features: set[str] | None) -> core.JsonValue:
    cursor = 0
    bare_words = False

    def peek() -> str:
        return text[cursor:cursor + 1]

    def expect(ch: str) -> None:
        nonlocal cursor
        if peek() != ch:
            raise ValueError("Invalid inline value.")
        cursor += 1

    def token() -> str:
        nonlocal cursor
        stop = _STOP.search(text, cursor)
        end = stop.start() if stop else len(text)
        raw = text[cursor:end]
        cursor = end
        if not raw:
            raise ValueError("Invalid inline value.")
        return raw

    def word(*, key: bool = False) -> core.JsonValue:
        nonlocal bare_words, cursor
        if peek() == '"':
            end = core._quoted_end(text, cursor)
            if end < 0:
                raise ValueError("Invalid inline value.")
            raw: str = json.loads(text[cursor:end])
            cursor = end
            return raw
        raw = token()
        if not key:
            if raw == "true":
                return True
            if raw == "false":
                return False
            if raw == "null":
                return None
            if _JSON_NUMBER.fullmatch(raw):
                return float(raw) if any(ch in raw for ch in ".eE") else core._parse_integer(raw)
        if not core._bare(raw):
            raise ValueError("Invalid inline value.")
        bare_words = True
        return raw

    def value(level: int) -> core.JsonValue:
        if level > core._MAX_JSON_DEPTH:
            raise ValueError(core._DEPTH_ERROR)
        ch = peek()
        if ch == "{":
            expect("{")
            result: core.JsonObject = {}
            if peek() != "}":
                while True:
                    key = word(key=True)
                    assert isinstance(key, str)
                    expect(":")
                    core._set(result, key, value(level + 1))
                    if peek() == "}":
                        break
                    expect(",")
            expect("}")
            return result
        if ch == "[":
            expect("[")
            items: list[core.JsonValue] = []
            if peek() != "]":
                while True:
                    items.append(value(level + 1))
                    if peek() == "]":
                        break
                    expect(",")
            expect("]")
            return items
        return word()

    result = value(depth)
    if cursor != len(text):
        raise ValueError("Invalid inline value.")
    core._validate(result)
    if bare_words and features is not None:
        features.add("inline")
    return result


def _inline_raw(raw: str) -> str:
    if raw.startswith(("{", "[")):
        try:
            return inline_text(core._parse(raw))
        except ValueError:
            pass
    return raw


def _inline_named(cell: str) -> str:
    quoted = cell.startswith('"')
    end = core._quoted_end(cell) if quoted else cell.find("=")
    if end <= 0 or cell[end:end + 1] != "=" or (not quoted and not core._segment(cell[:end])):
        return cell
    return cell[:end + 1] + _inline_raw(cell[end + 1:])


def _inline_table(lines: list[str], start: int, count: int, keyed: bool, out: list[str]) -> int:
    header = lines[start]
    next_entry = start + 1 + count
    if core._has_child_heading(header):
        next_entry = start + 1
        for row_index in range(count + 1):
            while next_entry < len(lines) and lines[next_entry].startswith(" "):
                next_entry += 1
            next_entry += int(row_index < count)
        out.extend(lines[start:next_entry])
        return next_entry
    fields = header.split("\t")[int(keyed):]
    if fields and fields[-1] == core._NAMED_MARKER:
        fields.pop()
    active = []
    for field in fields:
        mod = parse_header_cell(field, core._quoted_end, core._read_key, core._segment,
                                core._read_cell, core._safe_id, core._unicode).modifier
        if not is_hoisted(mod):
            active.append(mod)
    raw_ids = not keyed and bool(fields) and fields[0] == "id"
    out.append(header)
    for row in lines[start + 1:next_entry]:
        cells = row.split("\t")
        for position, cell in enumerate(cells):
            column = position - int(keyed)
            if column < 0 or (raw_ids and column == 0):
                continue
            if column >= len(active):
                cells[position] = _inline_named(cell)
            elif active[column].kind not in ("template", "iso"):
                cells[position] = _inline_raw(cell)
        out.append("\t".join(cells))
    return next_entry


def _inline_document(text: str) -> str:
    if text == "{}":
        return text
    lines = text.split("\n")
    root_count = re.fullmatch(r"\[([0-9]+)\]", lines[0]) if len(lines) > 1 else None
    if root_count:
        out = [lines[0]]
        _inline_table(lines, 1, int(root_count[1]), False, out)
        return "\n".join(out)
    if text.startswith("["):
        return inline_text(core._parse(text))
    out = []
    index = 0
    while index < len(lines):
        line = lines[index]
        _, tail = core._read_entry(line)
        list_count, keyed_count, rest = tail.groups()
        index += 1
        count = list_count if list_count is not None else keyed_count
        if count is None:
            raw = rest[1:]
            out.append(line[:len(line) - len(raw)] + inline_text(core._parse(raw)) if raw.startswith(("{", "[")) else line)
        else:
            out.append(line)
            index = _inline_table(lines, index, int(count), keyed_count is not None, out)
    return "\n".join(out)


def _flat_document(value: core.JsonRoot) -> str:
    if not isinstance(value, dict) or not value:
        return inline_text(value)
    return "\n".join(
        core._key(key) + ": " + (
            core._cell(value[key]) if isinstance(value[key], str) else inline_text(value[key])
        )
        for key in core._keys(value)
    )


def encode17(value: core.JsonRoot) -> str:
    return encode17_with_rules(value)[0]


def encode17_with_rules(value: core.JsonRoot) -> tuple[str, str]:
    """Format 1.7 text with its rules, kept from the pricing that chose it."""
    target = core._json(value)
    compact = core._encode_compact(value, profile17=True)
    try:
        inline = _inline_document(compact)
    except (ValueError, TypeError, OverflowError, RecursionError):
        inline = compact

    best: tuple[str, str] | None = None
    best_cost = float("inf")
    for text in dict.fromkeys((compact, inline, _flat_document(value))):
        priced = _price(text, target)
        if priced is not None and priced[0] < best_cost:
            best, best_cost = (text, priced[1]), priced[0]
    if best is None:
        raise ValueError("No Format 1.7 candidate.")
    for text in _dict_candidates(best[0]):
        priced = _price(text, target)
        if priced is not None and priced[0] < best_cost:
            best, best_cost = (text, priced[1]), priced[0]
    return best


def _price(text: str, target: str) -> tuple[float, str] | None:
    """Estimated payload plus rule tokens, and those rules. None if the text does not read back."""
    features: set[str] = set()
    try:
        value, extensions = core._read_document(_document_body(text, features), features)
        if core._json(value) == target:
            rules = core._document_rules(text, value, features, extensions)
            return estimate_tokens(text) + estimate_tokens(rules), rules
    except (ValueError, TypeError, OverflowError, RecursionError):
        pass
    return None


def _document_body(text: str, features: set[str]) -> str:
    if not text.startswith(DICT_PREFIX):
        return text
    features.add("dict")
    return expand_dict(text)
