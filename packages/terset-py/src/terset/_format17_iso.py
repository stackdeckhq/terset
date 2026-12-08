"""Format 1.7 ISO column masks and packed cells."""

import re

_ISO = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}(?:T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:[0-9]{2})?)?")
_MASK = re.compile(r"[0-9#TZ:.+-]+")
_DIGITS = re.compile(r"[0-9]+")
_MIN_ROWS = 3


def iso_mask(values: list[str]) -> str | None:
    if len(values) < _MIN_ROWS:
        return None
    size = len(values[0])
    if not all(len(value) == size and _ISO.fullmatch(value) for value in values):
        return None
    mask: list[str] = []
    for index, ch in enumerate(values[0]):
        if all(value[index] == ch for value in values):
            mask.append(ch)
        elif all("0" <= value[index] <= "9" for value in values):
            mask.append("#")
        else:
            return None
    return "".join(mask) if "#" in mask else None


def pack_iso(mask: str, value: str) -> str:
    return "".join(ch for slot, ch in zip(mask, value) if slot == "#")


def expand_iso(mask: str, slots: int, raw: str) -> str:
    if len(raw) != slots or not _DIGITS.fullmatch(raw):
        raise ValueError("Invalid packed ISO cell.")
    digits = iter(raw)
    value = "".join(next(digits) if ch == "#" else ch for ch in mask)
    if not _ISO.fullmatch(value):
        raise ValueError("Invalid packed ISO cell.")
    return value


def parse_iso_mask(mask: str) -> int:
    slots = mask.count("#")
    if not slots or not _MASK.fullmatch(mask):
        raise ValueError("Invalid ISO header.")
    return slots


def iso_savings(mask: str, cell_bytes: int, present: int) -> int:
    # Valid masks contain only ASCII, so length also gives their UTF-8 size.
    return cell_bytes - mask.count("#") * present - 1 - len(mask)
