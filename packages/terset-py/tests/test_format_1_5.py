"""Format 1.5 child tables, using the shared conformance suite."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.5"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for  # noqa: E402


class FormatOneFiveTests(unittest.TestCase):
    def test_shared_cases(self):
        self.assertEqual(json.loads((SUITE / "manifest.json").read_text(encoding="utf-8")), {"formatVersion": "1.5"})
        for case in json.loads((SUITE / "cases.json").read_text(encoding="utf-8")):
            with self.subTest(case=case["name"]):
                value, text = case["input"], case["encoded"]
                previous = encode(value, format="1.4")
                self.assertEqual(encode(value), previous)
                if "encoded14" in case:
                    self.assertEqual(previous, case["encoded14"])
                else:
                    self.assertGreaterEqual(len(previous.encode("utf-8")) - len(text.encode("utf-8")), 256)
                self.assertEqual(encode(value, format="1.5"), text)
                decoded = decode(text)
                self.assertEqual(json.dumps(decoded), json.dumps(value))
                self.assertEqual(encode(decoded, format="1.5"), text)

    def test_shared_rejections(self):
        for text in json.loads((SUITE / "rejections.json").read_text(encoding="utf-8")):
            with self.subTest(text=text):
                with self.assertRaises(ValueError) as decoded:
                    decode(text)
                with self.assertRaises(ValueError) as fitted:
                    rules_for(text)
                self.assertEqual(str(decoded.exception), str(fitted.exception))
