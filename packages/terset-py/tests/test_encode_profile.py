import inspect
import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for


class EncodeProfileTests(unittest.TestCase):
    def test_profiles(self):
        rows = [dict(name=name, city="San Francisco") for name in "ABCD"]
        child = json.loads((PACKAGE.parents[1] / "conformance/1.5/cases.json").read_text())[0]
        for value in (rows, rows[:2], child["input"]):
            compact = encode(value, profile="compact")
            self.assertEqual(compact, encode(value))
            self.assertEqual(compact, encode(value, format="1.7"))
            readable = encode(value, profile="readable")
            pinned = encode(value, format="1.5")
            self.assertEqual(readable, pinned)
            self.assertEqual(rules_for(readable), rules_for(pinned))
            for text in (compact, readable):
                self.assertEqual(decode(text), value)
        self.assertEqual(encode(child["input"], profile="readable"), child["encoded"])
        self.assertIn("city==San Francisco", encode(rows))
        self.assertNotIn("==", encode(rows, profile="readable"))
        self.assertEqual(encode(rows[:2]), encode(rows[:2], profile="readable"))

    def test_validation(self):
        for profile in ("compact", "readable", None):
            with self.assertRaises(TypeError) as error:
                encode([], format="1.7", profile=profile)
            self.assertEqual(str(error.exception), "Pass either format or profile, not both.")
        for profile in ("small", None, 1):
            with self.assertRaises(TypeError) as error:
                encode([], profile=profile)
            self.assertEqual(str(error.exception), 'profile must be "compact" or "readable".')
        with self.assertRaises(TypeError):
            encode([], format=None)
        signature = str(inspect.signature(encode))
        self.assertIn("<unset>", signature)
        self.assertNotIn("0x", signature)


if __name__ == "__main__":
    unittest.main()
