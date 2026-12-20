import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PACKAGE / "src"))
from terset import encode, static_rules


class StaticRulesTests(unittest.TestCase):
    def test_prompts(self):
        expected = json.loads((PACKAGE.parents[1] / "conformance/static-rules.json").read_text(encoding="utf-8"))
        self.assertEqual(static_rules(), expected["compact"])
        for key, prompt in expected.items():
            options = {"format" if key.startswith("1.") else "profile": key}
            self.assertEqual(static_rules(**options), prompt)

    def test_invalid_options_match_encode(self):
        for options in ({"format": None}, {"profile": None}, {"format": "2"}, {"profile": "short"},
                        {"format": "1.5", "profile": "readable"}):
            with self.assertRaises(TypeError) as original:
                encode([], **options)
            with self.assertRaises(TypeError) as cached:
                static_rules(**options)
            self.assertEqual(str(original.exception), str(cached.exception))
