"""Format 1.5 child tables, using the shared conformance suite."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.5"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for  # noqa: E402

CASES = json.loads((SUITE / "cases.json").read_text(encoding="utf-8"))


class FormatOneFiveTests(unittest.TestCase):
    def test_shared_cases(self):
        self.assertEqual(json.loads((SUITE / "manifest.json").read_text(encoding="utf-8")), {"formatVersion": "1.5"})
        for case in CASES:
            with self.subTest(case=case["name"]):
                value, text = case["input"], case["encoded"]
                previous = encode(value, format="1.4")
                self.assertEqual(encode(value, format="1.5"), text)
                if "childSavings" in case:
                    candidate = case.get("childCandidate", text)
                    self.assertEqual(len(previous.encode("utf-8")) - len(candidate.encode("utf-8")), case["childSavings"])
                elif "encoded14" in case:
                    self.assertEqual(previous, case["encoded14"])
                else:
                    self.assertGreaterEqual(len(previous.encode("utf-8")) - len(text.encode("utf-8")), 256)
                if "childCandidate" in case:
                    self.assertEqual(previous, text)
                    with self.assertRaises(ValueError) as rejected:
                        decode(case["childCandidate"])
                    self.assertEqual(str(rejected.exception), "Noncanonical Terset text.")
                self.assertEqual(encode(value, format="1.5"), text)
                decoded = decode(text)
                self.assertEqual(json.dumps(decoded), json.dumps(value))
                self.assertEqual(json.dumps(decode(previous)), json.dumps(value))
                self.assertEqual(encode(decoded, format="1.5"), text)

    def test_shared_rejections(self):
        cases_by_name = {case["name"]: case for case in CASES}
        for rejection in json.loads((SUITE / "rejections.json").read_text(encoding="utf-8")):
            text = rejection if isinstance(rejection, str) else rejection["text"]
            name = text if isinstance(rejection, str) else rejection["name"]
            with self.subTest(case=name):
                if isinstance(rejection, dict):
                    valid = cases_by_name[rejection["validCase"]]
                    previous = encode(valid["input"], format="1.4")
                    self.assertGreaterEqual(len(previous.encode("utf-8")) - len(text.encode("utf-8")), 256)
                with self.assertRaises(ValueError) as decoded:
                    decode(text)
                with self.assertRaises(ValueError) as fitted:
                    rules_for(text)
                self.assertEqual(str(decoded.exception), str(fitted.exception))
                if isinstance(rejection, dict):
                    self.assertEqual(str(decoded.exception), rejection["message"])
