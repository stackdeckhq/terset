"""Format 1.6 compact column modifiers: constants, sequences, templates and defaults."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import json
import re
from typing import Any

from ._format17_iso import iso_mask, iso_savings, pack_iso, parse_iso_mask
from ._format17_unicode import from_utf16_units, utf16_len, utf16_units

_TEMPLATE_FORBIDDEN = re.compile(r"[\x00-\x1f\x7f\x85\u2028\u2029\ud800-\udfff*=~]")
_HEADER_BASE = re.compile(r"[^=+~@]*")
_ISO_UTC = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\Z")
_STR_SEQ = re.compile(r"^(.*?)(\d+)([^0-9]*)\Z", re.DOTALL)
_INT_RE = re.compile(r"-?(?:0|[1-9]\d*)\Z")
_ISO_STEP = re.compile(r"([1-9]\d*)(ms|s|m|h|d)\Z")
_MAX_SAFE_INT = 9007199254740991
_DAY_MS = 86_400_000
_CYCLE_MS = 146_097 * _DAY_MS
_CYCLE_START = datetime(2000, 1, 1)
_EPOCH = datetime(1970, 1, 1)
_CYCLE_START_MS = (_CYCLE_START - _EPOCH).days * _DAY_MS

_TIME_UNITS: tuple[tuple[str, int], ...] = (
    ("d", 86_400_000),
    ("h", 3_600_000),
    ("m", 60_000),
    ("s", 1_000),
    ("ms", 1),
)


def utf8_bytes(text: str) -> int:
    """UTF-8 byte length matching JS TextEncoder (lone surrogates -> 3 bytes)."""
    return len(text) if text.isascii() else len(text.encode("utf-8", "replace"))


@dataclass(slots=True)
class ColumnModifier:
    kind: str  # "none" | "const" | "seqInt" | "seqStr" | "seqIso" | "template" | "default" | "iso"
    value: Any = None
    encoded: str = ""
    start: int = 0
    step: int = 0
    prefix: str = ""
    mid: str | None = None
    suffix: str = ""
    pad: int = 0
    start_text: str = ""
    step_label: str = ""
    default_inner: str | None = None
    default_raw: str | None = None
    mask: str = ""
    slots: int = 0


NONE_MOD = ColumnModifier("none")


def is_hoisted(mod: ColumnModifier) -> bool:
    return mod.kind in ("const", "seqInt", "seqStr", "seqIso")


def _is_safe_int(value: Any) -> bool:
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return abs(value) <= _MAX_SAFE_INT
    if isinstance(value, float):
        return value.is_integer() and abs(value) <= _MAX_SAFE_INT
    return False


def _parse_iso_ms(text: str) -> int | None:
    try:
        dt = datetime.fromisoformat(text[:-1] + "+00:00")
    except ValueError:
        return None
    ms = int(dt.timestamp() * 1000)
    # Re-verify exact round-trip formatting
    if _format_iso_ms(ms) != text:
        return None
    return ms


def _format_iso_ms(ms: int) -> str:
    sec, rem = divmod(ms, 1000)
    dt = datetime.fromtimestamp(sec, tz=timezone.utc)
    return f"{dt.year:04d}-{dt.month:02d}-{dt.day:02d}T{dt.hour:02d}:{dt.minute:02d}:{dt.second:02d}.{rem:03d}Z"


def _parse_iso_ms_js(text: str) -> int | None:
    # Move the year into a representable Gregorian cycle, including year zero.
    year = int(text[:4])
    cycles, year_in_cycle = divmod(year - 2000, 400)
    try:
        dt = datetime.fromisoformat(f"{2000 + year_in_cycle:04d}{text[4:-1]}")
    except ValueError:
        return None
    delta = dt - _EPOCH
    return cycles * _CYCLE_MS + delta.days * _DAY_MS + delta.seconds * 1000 + delta.microseconds // 1000


def _format_iso_ms_js(ms: int) -> str:
    if abs(ms) > 8_640_000_000_000_000:
        raise ValueError("Invalid timestamp sequence.")
    cycles, offset = divmod(ms - _CYCLE_START_MS, _CYCLE_MS)
    dt = _CYCLE_START + timedelta(milliseconds=offset)
    year = dt.year + 400 * cycles
    year_text = f"{year:04d}" if 0 <= year <= 9999 else f"{year:+07d}"
    return year_text + dt.isoformat(timespec="milliseconds")[4:] + "Z"


def _encode_template_inner(
    inner: str,
    safe_id: Callable[[str], bool],
    quote: Callable[[str], str],
    lone_check: Callable[[str], bool] | None = None,
) -> str:
    if safe_id(inner) and not inner.startswith('"') and (lone_check is None or not lone_check(inner)):
        return inner
    return quote(inner)


def decode_template_inner(raw: str, safe_id: Callable[[str], bool], unicode_fn: Callable[[str], str]) -> str:
    if raw.startswith('"'):
        try:
            parsed = json.loads(raw)
        except ValueError as err:
            raise ValueError("Invalid template cell.") from err
        if not isinstance(parsed, str):
            raise ValueError("Invalid template cell.")
        return unicode_fn(parsed)
    if not safe_id(raw):
        raise ValueError("Invalid bare text.")
    return unicode_fn(raw)


def apply_template(mod: ColumnModifier, inner: str) -> str:
    if mod.mid is None:
        return mod.prefix + inner + mod.suffix
    bar = inner.find("|")
    if bar < 0:
        raise ValueError("Invalid two-slot template cell.")
    return mod.prefix + inner[:bar] + mod.mid + inner[bar + 1:] + mod.suffix


def _find_interior_constant(inners: list[str], *, javascript: bool) -> str | None:
    if len(inners) < 3:
        return None
    use_units = javascript and any(utf16_len(inner) != len(inner) for inner in inners)
    if use_units:
        inners = [utf16_units(inner) for inner in inners]

    def forbidden(piece: str) -> bool:
        normalized = from_utf16_units(piece) if use_units else piece
        return "|" in normalized or _TEMPLATE_FORBIDDEN.search(normalized) is not None

    base = min(inners, key=len)
    if len(base) < 5 or len(base) > 128:
        return None
    second = inners[1] if inners[0] == base else inners[0]
    best_mid = ""
    for start in range(len(base) - 3):
        seed = base[start:start + 4]
        if forbidden(seed):
            continue
        if seed not in second:
            continue
        if not all(seed in s for s in inners):
            continue
        end = start + 4
        while end < len(base):
            cand = base[start:end + 1]
            if forbidden(cand):
                break
            if not all(cand in s for s in inners):
                break
            end += 1
        mid = base[start:end]
        if len(mid) > len(best_mid):
            valid_split = True
            for s in inners:
                idx = s.find(mid)
                if idx < 0 or "|" in s[:idx]:
                    valid_split = False
                    break
            if valid_split:
                best_mid = mid
    if len(best_mid) < 4:
        return None
    return from_utf16_units(best_mid) if use_units else best_mid


def _safe_affix(text: str, trim_leading: bool, trim_trailing: bool, ws: str) -> str:
    out = text
    if trim_leading:
        i = 0
        while i < len(out) and (out[i] in ws or _TEMPLATE_FORBIDDEN.search(out[i])):
            i += 1
        out = out[i:]
    if trim_trailing:
        end = len(out)
        while end > 0 and (out[end - 1] in ws or _TEMPLATE_FORBIDDEN.search(out[end - 1])):
            end -= 1
        out = out[:end]
    if _TEMPLATE_FORBIDDEN.search(out):
        return ""
    return out


def _lcp_lcs(strings: list[str], ws: str, *, javascript: bool) -> tuple[str, str]:
    if len(strings) < 2:
        return "", ""
    prefix = strings[0]
    for s in strings[1:]:
        if not prefix:
            break
        limit = min(len(prefix), len(s))
        j = 0
        while j < limit and prefix[j] == s[j]:
            j += 1
        prefix = prefix[:j]
    m = _TEMPLATE_FORBIDDEN.search(prefix)
    if m:
        prefix = prefix[:m.start()]
    if prefix and prefix[0] in ws:
        prefix = ""

    suffix = strings[0]
    for s in strings[1:]:
        if not suffix:
            break
        limit = min(len(suffix), len(s))
        j = 0
        while j < limit and suffix[len(suffix) - 1 - j] == s[len(s) - 1 - j]:
            j += 1
        suffix = suffix[len(suffix) - j:]
    for i in range(len(suffix) - 1, -1, -1):
        if _TEMPLATE_FORBIDDEN.search(suffix[i]):
            suffix = suffix[i + 1:]
            break
    if suffix and suffix[-1] in ws:
        suffix = ""

    width = utf16_len if javascript else len
    keep = min(map(width, strings)) - width(prefix)
    if keep < width(suffix):
        if javascript:
            units = utf16_units(suffix)
            suffix = from_utf16_units(units[len(units) - keep:])
            if suffix and 0xDC00 <= ord(suffix[0]) <= 0xDFFF:
                suffix = suffix[1:]
        else:
            suffix = suffix[len(suffix) - keep:]
    prefix = _safe_affix(prefix, True, False, ws)
    suffix = _safe_affix(suffix, False, True, ws)
    return prefix, suffix


def _detect_sequence(
    values: dict[int, Any],
    row_count: int,
    safe_id: Callable[[str], bool],
    quote: Callable[[str], str],
    unicode_fn: Callable[[str], str],
    *,
    javascript: bool,
) -> ColumnModifier | None:
    if row_count < 3 or len(values) != row_count:
        return None
    v0 = values[0]
    v1 = values[1]

    if _is_safe_int(v0) and _is_safe_int(v1):
        s0, s1 = int(v0), int(v1)
        step = s1 - s0
        if step != 0 and abs(step) <= _MAX_SAFE_INT:
            ok = True
            for i in range(2, row_count):
                vi = values[i]
                expected = s0 + i * step
                if not _is_safe_int(vi) or abs(expected) > _MAX_SAFE_INT or int(vi) != expected:
                    ok = False
                    break
            if ok:
                return ColumnModifier("seqInt", start=s0, step=step)

    if isinstance(v0, str) and isinstance(v1, str):
        u0 = unicode_fn(v0)
        u1 = unicode_fn(v1)
        if _ISO_UTC.fullmatch(u0) and _ISO_UTC.fullmatch(u1):
            parse_iso = _parse_iso_ms_js if javascript else _parse_iso_ms
            format_iso = _format_iso_ms_js if javascript else _format_iso_ms
            t0 = parse_iso(u0)
            t1 = parse_iso(u1)
            if t0 is not None and t1 is not None:
                step_ms = t1 - t0
                if step_ms > 0 and step_ms <= _MAX_SAFE_INT:
                    ok = True
                    for i in range(row_count):
                        vi = values[i]
                        try:
                            expected_iso = format_iso(t0 + i * step_ms)
                        except (ValueError, OverflowError, OSError):
                            ok = False
                            break
                        if not isinstance(vi, str) or expected_iso != unicode_fn(vi):
                            ok = False
                            break
                    if ok:
                        step_label = f"{step_ms}ms"
                        for unit, unit_ms in _TIME_UNITS:
                            if step_ms % unit_ms == 0:
                                step_label = f"{step_ms // unit_ms}{unit}"
                                break
                        return ColumnModifier("seqIso", start=t0, step=step_ms, start_text=u0, step_label=step_label)

        m0 = _STR_SEQ.match(u0)
        m1 = _STR_SEQ.match(u1)
        if m0 and m1 and m0.group(1) == m1.group(1) and m0.group(3) == m1.group(3):
            prefix, num_str0, suffix = m0.group(1), m0.group(2), m0.group(3)
            start = int(num_str0)
            nxt = int(m1.group(2))
            if abs(start) <= _MAX_SAFE_INT and abs(nxt) <= _MAX_SAFE_INT:
                step = nxt - start
                pad = len(num_str0)
                if step != 0 and abs(step) <= _MAX_SAFE_INT:
                    ok = True
                    for i in range(row_count):
                        cur = start + i * step
                        if cur < 0 or cur > _MAX_SAFE_INT:
                            ok = False
                            break
                        expected_str = prefix + str(cur).zfill(pad) + suffix
                        vi = values[i]
                        if not isinstance(vi, str) or unicode_fn(vi) != expected_str:
                            ok = False
                            break
                    if ok:
                        needs_quote = (
                            not safe_id(u0)
                            or u0.startswith('"')
                            or bool(_INT_RE.fullmatch(u0))
                            or "," in u0
                            or bool(_ISO_UTC.fullmatch(u0))
                        )
                        start_text = quote(u0) if needs_quote else u0
                        return ColumnModifier(
                            "seqStr",
                            prefix=prefix,
                            start=start,
                            pad=pad,
                            suffix=suffix,
                            step=step,
                            start_text=start_text,
                        )
    return None


def _dominant(count: int, rows: int, profile17: bool) -> bool:
    return count >= 3 and count >= 0.6 * rows if profile17 else count >= 2


def choose_column_modifier(
    values: dict[int, Any],
    row_count: int,
    write_cell: Callable[[Any], str],
    json_fn: Callable[[Any], str],
    safe_id: Callable[[str], bool],
    quote: Callable[[str], str],
    unicode_fn: Callable[[str], str],
    ws: str,
    is_raw_id: bool,
    allow_hoist: bool,
    lone_check: Callable[[str], bool] | None = None,
    *,
    profile17: bool = False,
    javascript: bool = False,
) -> ColumnModifier:
    if row_count < 3 or len(values) < 2:
        return NONE_MOD
    all_present = len(values) == row_count

    # 1. Constant column hoisting
    if allow_hoist and all_present:
        first = values[0]
        is_prim = first is None or isinstance(first, (bool, int, float, str))
        first_json = "" if is_prim else json_fn(first)
        all_same = True
        for i in range(1, row_count):
            cur = values[i]
            if cur is first:
                continue
            if is_prim:
                if type(cur) is not type(first) or cur != first:
                    if not (type(cur) in (int, float) and type(first) in (int, float) and cur == first):
                        all_same = False
                        break
            else:
                if json_fn(cur) != first_json:
                    all_same = False
                    break
        if all_same:
            encoded = write_cell(first)
            header_add = 2 + utf8_bytes(encoded)
            cell_bytes = utf8_bytes(unicode_fn(first)) if is_raw_id and isinstance(first, str) else utf8_bytes(encoded)
            saved = row_count * (cell_bytes + 1) - 1
            if saved > header_add:
                return ColumnModifier("const", value=first, encoded=encoded)

    # 2. Sequence column hoisting
    if allow_hoist and all_present:
        seq = _detect_sequence(values, row_count, safe_id, quote, unicode_fn, javascript=javascript)
        if seq is not None:
            header_add = utf8_bytes(format_modifier(seq))
            raw_total = sum(
                (utf8_bytes(unicode_fn(v)) if is_raw_id and isinstance(v, str) else utf8_bytes(write_cell(v))) + 1
                for v in values.values()
            )
            if raw_total - 1 > header_add:
                return seq

    # Baseline cell bytes
    base_cell_bytes = 0
    encoded_cache: list[str] = []
    all_strings = True
    present_strings: list[str] = []
    for i in range(row_count):
        if i not in values:
            continue
        v = values[i]
        if isinstance(v, str):
            present_strings.append(unicode_fn(v))
        else:
            all_strings = False
        c = unicode_fn(v) if is_raw_id and isinstance(v, str) else write_cell(v)
        encoded_cache.append(c)
        base_cell_bytes += utf8_bytes(c)

    best = NONE_MOD
    best_delta = 0

    # 3. Default value alone
    if all_present:
        freq: dict[str, list[Any]] = {}
        for i in range(row_count):
            c = encoded_cache[i]
            entry = freq.get(c)
            if entry is not None:
                entry[0] += 1
            else:
                freq[c] = [1, values[i]]
        top_cell = ""
        top_count = 0
        top_value: Any = None
        for c, (cnt, val) in freq.items():
            if cnt > top_count:
                top_count = cnt
                top_cell = c
                top_value = val
        if _dominant(top_count, row_count, profile17) and top_cell:
            def_encoded = write_cell(top_value)
            if not def_encoded.startswith("="):
                def_bytes = utf8_bytes(def_encoded)
                new_cell_bytes = 0
                for i in range(row_count):
                    c = write_cell(values[i])
                    if c != def_encoded:
                        new_cell_bytes += utf8_bytes(c)
                delta = base_cell_bytes - (new_cell_bytes + 1 + def_bytes)
                if delta > best_delta:
                    best_delta = delta
                    best = ColumnModifier("default", value=top_value, encoded=def_encoded)

    # 4. String template (~pre*suf, ~pre*suf=def, and 2-slot ~pre*mid*suf)
    if all_strings and len(present_strings) >= 2:
        prefix, suffix = _lcp_lcs(present_strings, ws, javascript=javascript)
        end_offset = len(suffix)
        raw_inners = [
            s[len(prefix): len(s) - end_offset if end_offset else len(s)]
            for s in present_strings
        ]
        inners = [_encode_template_inner(s, safe_id, quote, lone_check) for s in raw_inners]
        tmpl_cell_bytes = sum(utf8_bytes(c) for c in inners)
        tmpl_header_add = 2 + utf8_bytes(prefix) + utf8_bytes(suffix)
        tmpl_delta = base_cell_bytes - (tmpl_cell_bytes + tmpl_header_add)
        if tmpl_delta > best_delta:
            best_delta = tmpl_delta
            best = ColumnModifier("template", prefix=prefix, suffix=suffix)

        if all_present:
            tfreq: dict[str, int] = {}
            for c in inners:
                tfreq[c] = tfreq.get(c, 0) + 1
            top_raw = ""
            top_count = 0
            for c, cnt in tfreq.items():
                if cnt > top_count:
                    top_count = cnt
                    top_raw = c
            if _dominant(top_count, row_count, profile17) and top_raw and "\t" not in top_raw and "\n" not in top_raw and "*" not in top_raw:
                top_bytes = utf8_bytes(top_raw)
                combo_header_add = tmpl_header_add + 1 + top_bytes
                combo_cell_bytes = tmpl_cell_bytes - top_count * top_bytes
                combo_delta = base_cell_bytes - (combo_cell_bytes + combo_header_add)
                if combo_delta > best_delta:
                    best_delta = combo_delta
                    best = ColumnModifier(
                        "template",
                        prefix=prefix,
                        suffix=suffix,
                        default_inner=decode_template_inner(top_raw, safe_id, unicode_fn),
                        default_raw=top_raw,
                    )

        mid = _find_interior_constant(raw_inners, javascript=javascript)
        if mid is not None:
            two_cells = []
            for s in raw_inners:
                idx = s.find(mid)
                two_cells.append(_encode_template_inner(f"{s[:idx]}|{s[idx + len(mid):]}", safe_id, quote, lone_check))
            two_cell_bytes = sum(utf8_bytes(c) for c in two_cells)
            two_header_add = tmpl_header_add + 1 + utf8_bytes(mid)
            two_delta = base_cell_bytes - (two_cell_bytes + two_header_add)
            if two_delta > best_delta:
                best_delta = two_delta
                best = ColumnModifier("template", prefix=prefix, mid=mid, suffix=suffix)

        mask = iso_mask(present_strings) if profile17 else None
        if mask is not None and iso_savings(mask, base_cell_bytes, len(present_strings)) > best_delta:
            best = ColumnModifier("iso", mask=mask, slots=mask.count("#"))

    return best


def format_modifier(mod: ColumnModifier) -> str:
    if mod.kind == "none":
        return ""
    if mod.kind == "const":
        return f"=={mod.encoded}"
    if mod.kind == "seqInt":
        return f"+={mod.start}" if mod.step == 1 else f"+={mod.start},{mod.step}"
    if mod.kind == "seqStr":
        return f"+={mod.start_text}" if mod.step == 1 else f"+={mod.start_text},{mod.step}"
    if mod.kind == "seqIso":
        return f"+={mod.start_text},{mod.step_label}"
    if mod.kind == "template":
        body = f"~{mod.prefix}*{mod.mid}*{mod.suffix}" if mod.mid is not None else f"~{mod.prefix}*{mod.suffix}"
        return f"{body}={mod.default_raw}" if mod.default_raw is not None else body
    if mod.kind == "default":
        return f"={mod.encoded}"
    if mod.kind == "iso":
        return f"@{mod.mask}"
    return ""


def encode_modified_cell(
    value: Any,
    mod: ColumnModifier,
    write_cell: Callable[[Any], str],
    safe_id: Callable[[str], bool],
    quote: Callable[[str], str],
    unicode_fn: Callable[[str], str],
    lone_check: Callable[[str], bool] | None = None,
) -> str:
    if mod.kind == "default":
        encoded = write_cell(value)
        return "" if encoded == mod.encoded else encoded
    if mod.kind == "iso" and isinstance(value, str):
        return pack_iso(mod.mask, value)
    if mod.kind == "template":
        if not isinstance(value, str):
            return write_cell(value)
        u = unicode_fn(value)
        end = len(u) - len(mod.suffix) if mod.suffix else len(u)
        inner = u[len(mod.prefix):end]
        if mod.mid is not None:
            idx = inner.find(mod.mid)
            slot = f"{inner[:idx]}|{inner[idx + len(mod.mid):]}"
        else:
            slot = inner
        encoded = _encode_template_inner(slot, safe_id, quote, lone_check)
        return "" if mod.default_raw is not None and encoded == mod.default_raw else encoded
    return write_cell(value)


def generate_sequence_value(mod: ColumnModifier, index: int) -> Any:
    if mod.kind == "seqInt":
        v = mod.start + index * mod.step
        if abs(v) > _MAX_SAFE_INT:
            raise ValueError("Sequence value out of safe integer range.")
        return v
    if mod.kind == "seqIso":
        return _format_iso_ms_js(mod.start + index * mod.step)
    cur = mod.start + index * mod.step
    if cur < 0 or cur > _MAX_SAFE_INT:
        raise ValueError("Sequence value out of range.")
    return mod.prefix + str(cur).zfill(mod.pad) + mod.suffix


@dataclass(slots=True)
class ParsedHeaderCell:
    base: str
    path: list[str]
    nullable_parent_depth: int
    modifier: ColumnModifier


def parse_header_cell(
    raw: str,
    quoted_end: Callable[[str], int],
    read_key: Callable[[str], str],
    segment: Callable[[str], bool],
    read_cell: Callable[[str], Any],
    safe_id: Callable[[str], bool],
    unicode_fn: Callable[[str], str],
) -> ParsedHeaderCell:
    nullable_parent_depth = -1
    if raw.startswith('"'):
        base_end = quoted_end(raw)
        if base_end < 0:
            raise ValueError("Invalid header.")
        path = [read_key(raw[:base_end])]
    else:
        m = _HEADER_BASE.match(raw)
        base_end = m.end() if m is not None else 0
        base_str = raw[:base_end]
        if not base_str:
            raise ValueError("Invalid header.")
        if "?." in base_str:
            parts = base_str.split(".")
            path = []
            for i, seg in enumerate(parts):
                if seg.endswith("?"):
                    if i == len(parts) - 1 or nullable_parent_depth != -1:
                        raise ValueError("Invalid header.")
                    seg = seg[:-1]
                    nullable_parent_depth = i
                if not segment(seg):
                    raise ValueError("Invalid header.")
                path.append(seg)
        else:
            path = base_str.split(".")
            if not all(segment(p) for p in path):
                raise ValueError("Invalid header.")

    base = raw[:base_end]
    rest = raw[base_end:]
    if not rest:
        return ParsedHeaderCell(base, path, nullable_parent_depth, NONE_MOD)

    if rest.startswith("@"):
        if nullable_parent_depth >= 0:
            raise ValueError("Invalid ISO header.")
        mask = rest[1:]
        return ParsedHeaderCell(base, path, nullable_parent_depth, ColumnModifier("iso", mask=mask, slots=parse_iso_mask(mask)))

    if rest.startswith("=="):
        val_raw = rest[2:]
        if not val_raw:
            raise ValueError("Invalid constant header.")
        return ParsedHeaderCell(base, path, nullable_parent_depth, ColumnModifier("const", value=read_cell(val_raw), encoded=val_raw))

    if rest.startswith("+="):
        spec = rest[2:]
        if not spec:
            raise ValueError("Invalid sequence header.")
        return ParsedHeaderCell(base, path, nullable_parent_depth, _parse_sequence_spec(spec, quoted_end, safe_id, unicode_fn))

    if rest.startswith("~"):
        body = rest[1:]
        star = body.find("*")
        if star < 0:
            raise ValueError("Invalid template header.")
        prefix = body[:star]
        after_star = body[star + 1:]
        star2 = after_star.find("*")
        mid: str | None = None
        if star2 >= 0:
            mid = after_star[:star2]
            tail = after_star[star2 + 1:]
            if utf16_len(mid) < 4 or "|" in mid or _TEMPLATE_FORBIDDEN.search(mid):
                raise ValueError("Invalid template header.")
            if "*" in tail:
                raise ValueError("Invalid template header.")
        else:
            tail = after_star
        eq = tail.find("=")
        suffix = tail if eq < 0 else tail[:eq]
        default_raw = None if eq < 0 else tail[eq + 1:]
        if _TEMPLATE_FORBIDDEN.search(prefix) or _TEMPLATE_FORBIDDEN.search(suffix):
            raise ValueError("Invalid template header.")
        if default_raw is not None and default_raw == "":
            raise ValueError("Invalid template default.")
        default_inner = decode_template_inner(default_raw, safe_id, unicode_fn) if default_raw is not None else None
        return ParsedHeaderCell(
            base,
            path,
            nullable_parent_depth,
            ColumnModifier("template", prefix=prefix, mid=mid, suffix=suffix, default_inner=default_inner, default_raw=default_raw),
        )

    if rest.startswith("="):
        def_raw = rest[1:]
        if not def_raw:
            raise ValueError("Invalid default header.")
        return ParsedHeaderCell(base, path, nullable_parent_depth, ColumnModifier("default", value=read_cell(def_raw), encoded=def_raw))

    raise ValueError("Invalid header.")


def _parse_step_int(text: str) -> int:
    if not _INT_RE.fullmatch(text):
        raise ValueError("Invalid sequence step.")
    step = int(text)
    if step == 0 or abs(step) > _MAX_SAFE_INT:
        raise ValueError("Invalid sequence step.")
    return step


def _build_string_seq(start_val: str, start_text: str, step_part: str | None) -> ColumnModifier:
    match = _STR_SEQ.match(start_val)
    if not match:
        raise ValueError("Invalid string sequence start.")
    prefix, num_str, suffix = match.group(1), match.group(2), match.group(3)
    start = int(num_str)
    if abs(start) > _MAX_SAFE_INT:
        raise ValueError("Invalid string sequence start.")
    step = 1 if step_part is None else _parse_step_int(step_part)
    return ColumnModifier("seqStr", prefix=prefix, start=start, pad=len(num_str), suffix=suffix, step=step, start_text=start_text)


def _parse_sequence_spec(
    spec: str,
    quoted_end: Callable[[str], int],
    safe_id: Callable[[str], bool],
    unicode_fn: Callable[[str], str],
) -> ColumnModifier:
    step_part: str | None = None
    if spec.startswith('"'):
        end = quoted_end(spec)
        if end < 0:
            raise ValueError("Invalid sequence header.")
        start_part = spec[:end]
        tail = spec[end:]
        if tail:
            if not tail.startswith(","):
                raise ValueError("Invalid sequence header.")
            step_part = tail[1:]
        try:
            parsed = json.loads(start_part)
        except ValueError as err:
            raise ValueError("Invalid sequence header.") from err
        if not isinstance(parsed, str):
            raise ValueError("Invalid sequence header.")
        return _build_string_seq(unicode_fn(parsed), start_part, step_part)

    comma = spec.rfind(",")
    if comma >= 0:
        start_part = spec[:comma]
        step_part = spec[comma + 1:]
    else:
        start_part = spec

    if _INT_RE.fullmatch(start_part):
        start = int(start_part)
        if abs(start) > _MAX_SAFE_INT:
            raise ValueError("Invalid sequence start.")
        step = 1 if step_part is None else _parse_step_int(step_part)
        return ColumnModifier("seqInt", start=start, step=step)

    if _ISO_UTC.fullmatch(start_part) and step_part is not None:
        iso_match = _ISO_STEP.fullmatch(step_part)
        if iso_match:
            amount = int(iso_match.group(1))
            unit = iso_match.group(2)
            unit_ms = next(ms for u, ms in _TIME_UNITS if u == unit)
            start_ms = _parse_iso_ms_js(start_part)
            step_ms = amount * unit_ms
            if start_ms is None or step_ms <= 0 or step_ms > _MAX_SAFE_INT:
                raise ValueError("Invalid timestamp sequence.")
            return ColumnModifier("seqIso", start=start_ms, step=step_ms, start_text=start_part, step_label=step_part)

    if not safe_id(start_part):
        raise ValueError("Invalid sequence header.")
    return _build_string_seq(unicode_fn(start_part), start_part, step_part)


def has_header_modifier(raw: str, quoted_end: Callable[[str], int]) -> bool:
    if raw.startswith('"'):
        end = quoted_end(raw)
        return 0 <= end < len(raw)
    return "=" in raw or "+" in raw or "~" in raw or "@" in raw or "?." in raw


def is_hoisted_heading(heading: str, quoted_end: Callable[[str], int]) -> bool:
    if heading.startswith('"'):
        end = quoted_end(heading)
        if end < 0:
            return False
        rest = heading[end:]
        return rest.startswith("==") or rest.startswith("+=")
    eq = heading.find("==")
    if eq > 0 and "~" not in heading[:eq] and "=" not in heading[:eq]:
        return True
    plus = heading.find("+=")
    if plus > 0 and "~" not in heading[:plus] and "=" not in heading[:plus]:
        return True
    return False
