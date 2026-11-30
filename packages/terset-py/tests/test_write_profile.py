"""Write profile behavior from the shared conformance suite."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "write-profile"
sys.path.insert(0, str(PACKAGE / "src"))

import terset


def load(name):
    return json.loads((SUITE / name).read_text(encoding="utf-8"), parse_int=float)


class WriteProfileTests(unittest.TestCase):
    def test_manifest(self):
        self.assertEqual(load("manifest.json"), {"profile": "write"})

    def test_shared_cases(self):
        for case in load("cases.json"):
            with self.subTest(case=case["name"]):
                actual = terset.read_rows(case["text"], case["columns"])
                self.assertEqual(actual, case["records"])
                self.assertEqual(terset.encode(actual), terset.encode(case["records"]))

    def test_shared_rejections(self):
        for case in load("rejections.json"):
            with self.subTest(case=case["name"]):
                with self.assertRaises(ValueError):
                    terset.read_rows(case["text"], case["columns"])
                if case.get("invalidColumns"):
                    with self.assertRaises(ValueError):
                        terset.write_prompt(case["columns"])

    def test_prompt(self):
        prompt = terset.write_prompt([
            {"path": "id", "type": "string"},
            {"path": "address.zone", "type": "number"},
            {"path": "active", "type": "boolean"},
        ])
        for phrase in (
            "id (text), address.zone (number), active (true or false)",
            "without repeating the header",
            "END_ROWS on its own line",
            "keep trailing tabs",
            '"" for empty text',
            "as a JSON string",
            "JSON.stringify spelling for numbers",
        ):
            self.assertIn(phrase, prompt)
        self.assertEqual(prompt.split("\n")[-1], "id\taddress.zone\tactive")

    def test_prompt_quotes_reserved_lines(self):
        self.assertIn("Quote a one-column text value", terset.write_prompt([{"path": "label", "type": "string"}]))

    def test_invalid_cell_location(self):
        with self.assertRaisesRegex(ValueError, r"Row 2.*address\.zone.*number"):
            terset.read_rows("pear\t2\nplum\tbad\nEND_ROWS", [
                {"path": "label", "type": "string"},
                {"path": "address.zone", "type": "number"},
            ])
