from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Any
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
CONFORMANCE = PACKAGE.parents[1] / "conformance"
sys.path.insert(0, str(PACKAGE / "src"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from terset import EncodedWithRules, decode, encode, encode_with_rules, rules_for  # noqa: E402
from test_terset import expand_case, fixture_integer  # noqa: E402

SUITES = ("", "1.1/", "1.2/", "1.3/", "1.4/", "1.5/", "1.6/", "1.7/")
OPTIONS: tuple[dict[str, Any], ...] = (
    {},
    {"profile": "compact"},
    {"profile": "readable"},
    *({"format": version} for version in ("1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7")),
)


def inputs() -> list[tuple[str, Any]]:
    found: list[tuple[str, Any]] = []
    for suite in SUITES:
        cases = json.loads((CONFORMANCE / suite / "cases.json").read_text(encoding="utf-8"), parse_int=fixture_integer)
        found.extend((suite + case["name"], expand_case(case)[0]) for case in cases)
    rules_cases = json.loads((PACKAGE.parent / "terset/tests/rules-cases.json").read_text(encoding="utf-8"))
    found.extend(("rules: " + case["name"], decode(case["text"])) for case in rules_cases)
    return found


class EncodeWithRulesTests(unittest.TestCase):
    def test_matches_encode_then_rules_for_for_every_option(self) -> None:
        cases = inputs()
        self.assertGreater(len(cases), 300)
        for name, value in cases:
            for options in OPTIONS:
                with self.subTest(name=name, options=options):
                    text = encode(value, **options)
                    self.assertEqual(encode_with_rules(value, **options), (text, rules_for(text)))

    def test_returns_a_named_pair_and_validates_like_encode(self) -> None:
        rows = [{"name": name, "city": "San Francisco"} for name in "ABCD"]
        result = encode_with_rules(rows)
        self.assertIsInstance(result, EncodedWithRules)
        text, rules = result
        self.assertEqual((result.text, result.rules), (text, rules))
        self.assertEqual(result, encode_with_rules(rows, profile="compact"))
        with self.assertRaises(TypeError):
            encode_with_rules(rows, format="1.7", profile="readable")  # type: ignore[call-overload]
        with self.assertRaises(TypeError):
            encode_with_rules("x")  # type: ignore[arg-type]
        with self.assertRaises(TypeError):
            encode_with_rules([float("nan")])


if __name__ == "__main__":
    unittest.main()
