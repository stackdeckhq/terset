"""Format 1.3 sparse tables, using the shared conformance suite."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.3"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for  # noqa: E402
from test_format_1_2 import key_order  # noqa: E402


class FormatOneThreeTests(unittest.TestCase):
    def test_default_format_and_legacy_pin(self):
        rows = [{"event": "deploy", "status": "ok"}, {"event": "marker"}]
        self.assertEqual(encode(rows), "[2]\nevent\tstatus\ndeploy\tok\nmarker\t")
        self.assertEqual(encode(rows, format="1.2"), "[2]\nevent\tname=value\ndeploy\tstatus=ok\nmarker")

    def assert_value_and_key_order(self, actual, expected):
        self.assertEqual(actual, expected)
        if isinstance(expected, dict):
            self.assertEqual(list(actual), list(expected))
            for key in expected:
                self.assert_value_and_key_order(actual[key], expected[key])
        elif isinstance(expected, list):
            for child, expected_child in zip(actual, expected):
                self.assert_value_and_key_order(child, expected_child)

    def test_shared_cases(self):
        self.assertEqual(json.loads((SUITE / "manifest.json").read_text(encoding="utf-8")), {"formatVersion": "1.3"})
        for case in json.loads((SUITE / "cases.json").read_text(encoding="utf-8"), parse_int=float):
            with self.subTest(case=case["name"]):
                value, text = case["input"], case["encoded"]
                legacy = encode(value, format="1.2")
                if "encoded12" in case:
                    self.assertEqual(legacy, case["encoded12"])
                    self.assert_value_and_key_order(decode(legacy), key_order(value))
                self.assertEqual(encode(value, format="1.3"), text)
                decoded = decode(text)
                self.assert_value_and_key_order(decoded, key_order(value))
                self.assertEqual(encode(decoded, format="1.3"), text)
                self.assertLessEqual(len(text.encode("utf-8")), len(legacy.encode("utf-8")))

    def test_shared_rejections(self):
        for text in json.loads((SUITE / "rejections.json").read_text(encoding="utf-8")):
            with self.subTest(text=text):
                with self.assertRaises(ValueError) as read:
                    decode(text)
                with self.assertRaises(ValueError) as rules:
                    rules_for(text)
                self.assertEqual(str(read.exception), str(rules.exception))

    def test_blank_named_row_has_one_absent_positional_cell(self):
        field = "x" * 100
        rows = [{field: "a: 7", "a": 1, "b": 2, "c": 3, "d": 4}, {field: 2}, {field: 3}, {field: 4}, {}]
        text = f'[5]\n{field}\tname=value\n"a: 7"\ta=1\tb=2\tc=3\td=4\n2\n3\n4\n'
        self.assertEqual(decode(text), rows)
        self.assertEqual(encode(rows, format="1.3"), text)

    def test_mixed_split_byte_margin(self):
        for length in (127, 128):
            with self.subTest(length=length):
                field = "x" * length
                rows = [
                    {"event": "one", field: 1, "a": 2, "b": 3, "c": 4, "d": 5},
                    {"event": "two", field: 6}, {"event": "three"}, {"event": "four", field: 7}, {"event": "five"},
                ]
                text = encode(rows, format="1.3")
                mixed = f"[5]\nevent\t{field}\tname=value\none\t1\ta=2\tb=3\tc=4\td=5\ntwo\t6\nthree\t\nfour\t7\nfive\t"
                legacy = encode(rows, format="1.2")
                self.assertEqual(len(legacy.encode("utf-8")) - len(mixed.encode("utf-8")), 2 * length)
                self.assertEqual(text, mixed if length == 128 else encode(rows, format="1.0"))
