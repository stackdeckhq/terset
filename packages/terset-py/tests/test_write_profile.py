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
    def test_boolean_options(self):
        prompts = load("boolean-prompts.json")
        columns = [{"path": "active", "type": "boolean", "default": False}]
        for compact in (False, True):
            template = prompts["compact" if compact else "full"]
            end = "\n---" if compact else "\nEND_ROWS"
            for short in (False, True):
                options = {"compact": compact, "short_booleans": short}
                expected = template.format(boolean="1/0" if short else "true or false")
                self.assertEqual(terset.write_prompt(columns, **options), expected)
                for word, digit, active in (("true", "1", True), ("false", "0", False)):
                    rows = [{"active": active}]
                    self.assertEqual(terset.read_rows(word + end, columns, **options), rows)
                    if short:
                        self.assertEqual(terset.read_rows(digit + end, columns, **options), rows)
                    else:
                        with self.assertRaises(ValueError):
                            terset.read_rows(digit + end, columns, **options)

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
        ):
            self.assertIn(phrase, prompt)
        self.assertNotIn("JSON.stringify", prompt)
        self.assertEqual(prompt.split("\n")[-1], "id\taddress.zone\tactive")

    def test_prompt_quotes_reserved_lines(self):
        self.assertIn("Quote a one-column text value", terset.write_prompt([{"path": "label", "type": "string"}]))

    def test_number_types(self):
        # Whole numbers within [-2**53, 2**53] are ints whatever their spelling, so
        # json.dumps writes them as JavaScript's JSON.stringify does. Others are floats.
        cases = (
            ("1e3", 1000, int),
            ("2.0", 2, int),
            ("-1.5E2", -150, int),
            ("0.0", 0, int),
            ("0e5", 0, int),
            ("9007199254740992", 2**53, int),
            ("-9007199254740992", -(2**53), int),
            # The nearest binary64 value is 2**53, a whole number within the range.
            ("9007199254740993", 2**53, int),
            ("9007199254740994", 9007199254740994.0, float),
            ("1e16", 1e16, float),
            ("1e21", 1e21, float),
            ("1.50", 1.5, float),
            ("1e-3", 0.001, float),
        )
        for cell, value, kind in cases:
            with self.subTest(cell=cell):
                [record] = terset.read_rows(f"{cell}\nEND_ROWS", [{"path": "x", "type": "number"}])
                self.assertEqual(record["x"], value)
                self.assertIs(type(record["x"]), kind)

    def test_invalid_cell_location(self):
        with self.assertRaisesRegex(ValueError, r"Row 2.*address\.zone.*number"):
            terset.read_rows("pear\t2\nplum\tbad\nEND_ROWS", [
                {"path": "label", "type": "string"},
                {"path": "address.zone", "type": "number"},
            ])
