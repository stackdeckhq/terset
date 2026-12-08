"""Format 1.4 break rows, using the shared conformance suite."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.4"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for  # noqa: E402


class FormatOneFourTests(unittest.TestCase):
    def test_writes_format_1_4_break_rows(self):
        rows = [{"time": 9, "room": "Oak", "index": 1, "session": "Maps"},
                {"index": 2},
                {"time": 12, "room": "Pine", "index": 3, "session": "Skies"}]
        text = "[3]\ntime\troom\tindex\tsession\tname=value\n9\tOak\tindex=1\tMaps\nindex=2\n12\tPine\tindex=3\tSkies"
        self.assertEqual(encode(rows, format="1.4"), text)
        self.assertEqual(decode(text), rows)
        self.assertEqual(decode(encode(rows)), rows)

    def test_shared_cases(self):
        self.assertEqual(json.loads((SUITE / "manifest.json").read_text(encoding="utf-8")), {"formatVersion": "1.4"})
        for case in json.loads((SUITE / "cases.json").read_text(encoding="utf-8"), parse_int=float):
            with self.subTest(case=case["name"]):
                value, text = case["input"], case["encoded"]
                legacy = case.get("encoded13", text)
                self.assertEqual(encode(value, format="1.3"), legacy)
                self.assertEqual(encode(value, format="1.4"), text)
                for encoded in (legacy, text):
                    decoded = decode(encoded)
                    self.assertEqual(decoded, value)
                    self.assertEqual(encode(decoded, format="1.4"), text)

    def test_shared_rejections(self):
        for text in json.loads((SUITE / "rejections.json").read_text(encoding="utf-8")):
            with self.subTest(text=text):
                with self.assertRaises(ValueError) as decoded:
                    decode(text)
                with self.assertRaises(ValueError) as fitted:
                    rules_for(text)
                self.assertEqual(str(decoded.exception), str(fitted.exception))
