"""Unicode category additions for Node 24's token estimator."""

import re
import struct


def utf16_key(text: str) -> bytes:
    return text.encode("utf-16-be", "surrogatepass")


def utf16_len(text: str) -> int:
    return len(text) if text.isascii() else len(utf16_key(text)) // 2


def utf16_units(text: str) -> str:
    """Expose UTF-16 code units as individual Python characters for slicing."""
    return "".join(chr(unit) for (unit,) in struct.iter_unpack(">H", utf16_key(text)))


def from_utf16_units(text: str) -> str:
    return utf16_key(text).decode("utf-16-be", "surrogatepass")


# Python 3.10 uses Unicode 13.0, while the reference Node 24 uses 17.0.
# These are the additional L and N code points, derived by comparing the
# Unicode 13.0 data with Node's property escapes. This keeps the pricing
# fixed across supported Python versions without a runtime dependency.
ADDITIONAL_LETTERS = re.compile(
    r"[\u0870-\u0887\u0889-\u088f\u08b5\u08c8-\u08c9\u0c5c-\u0c5d\u0cdc-\u0cdd\u170d\u171f\u1b4c"
    r"\u1c89-\u1c8a\u2c2f\u2c5f\u9ffd-\u9fff\ua7c0-\ua7c1\ua7cb-\ua7dc\ua7f1-\ua7f4\U00010570-\U0001057a"
    r"\U0001057c-\U0001058a\U0001058c-\U00010592\U00010594-\U00010595\U00010597-\U000105a1"
    r"\U000105a3-\U000105b1\U000105b3-\U000105b9\U000105bb-\U000105bc\U000105c0-\U000105f3"
    r"\U00010780-\U00010785\U00010787-\U000107b0\U000107b2-\U000107ba\U00010940-\U00010959"
    r"\U00010d4a-\U00010d65\U00010d6f-\U00010d85\U00010ec2-\U00010ec7\U00010f70-\U00010f81"
    r"\U00011071-\U00011072\U00011075\U0001123f-\U00011240\U00011380-\U00011389\U0001138b\U0001138e"
    r"\U00011390-\U000113b5\U000113b7\U000113d1\U000113d3\U00011740-\U00011746\U00011ab0-\U00011abf"
    r"\U00011bc0-\U00011be0\U00011db0-\U00011ddb\U00011f02\U00011f04-\U00011f10\U00011f12-\U00011f33"
    r"\U00012f90-\U00012ff0\U0001342f\U00013441-\U00013446\U00013460-\U000143fa\U00016100-\U0001611d"
    r"\U00016a70-\U00016abe\U00016d40-\U00016d6c\U00016ea0-\U00016eb8\U00016ebb-\U00016ed3"
    r"\U00016ff2-\U00016ff3\U000187f8-\U000187ff\U00018cff\U00018d09-\U00018d1e\U00018d80-\U00018df2"
    r"\U0001aff0-\U0001aff3\U0001aff5-\U0001affb\U0001affd-\U0001affe\U0001b11f-\U0001b122\U0001b132"
    r"\U0001b155\U0001df00-\U0001df1e\U0001df25-\U0001df2a\U0001e030-\U0001e06d\U0001e290-\U0001e2ad"
    r"\U0001e4d0-\U0001e4eb\U0001e5d0-\U0001e5ed\U0001e5f0\U0001e6c0-\U0001e6de\U0001e6e0-\U0001e6e2"
    r"\U0001e6e4-\U0001e6e5\U0001e6e7-\U0001e6ed\U0001e6f0-\U0001e6f4\U0001e6fe-\U0001e6ff"
    r"\U0001e7e0-\U0001e7e6\U0001e7e8-\U0001e7eb\U0001e7ed-\U0001e7ee\U0001e7f0-\U0001e7fe"
    r"\U0002a6de-\U0002a6df\U0002b735-\U0002b73f\U0002cea2-\U0002cead\U0002ebf0-\U0002ee5d"
    r"\U00031350-\U00033479]"
)
ADDITIONAL_NUMBERS = re.compile(
    r"[\U00010d40-\U00010d49\U000116d0-\U000116e3\U00011bf0-\U00011bf9\U00011de0-\U00011de9"
    r"\U00011f50-\U00011f59\U00016130-\U00016139\U00016ac0-\U00016ac9\U00016d70-\U00016d79"
    r"\U00016ff4-\U00016ff6\U0001ccf0-\U0001ccf9\U0001d2c0-\U0001d2d3\U0001e4f0-\U0001e4f9"
    r"\U0001e5f1-\U0001e5fa]"
)
