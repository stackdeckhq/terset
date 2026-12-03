"""Format 1.6 compact column modifiers and Write Profile v2 tests."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.6"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import WriteColumn, decode, encode, read_rows, rules_for, write_prompt  # noqa: E402


class FormatOneSixTests(unittest.TestCase):
    def test_shared_conformance_suite(self):
        self.assertEqual(json.loads((SUITE / "manifest.json").read_text(encoding="utf-8")), {"formatVersion": "1.6"})
        for case in json.loads((SUITE / "cases.json").read_text(encoding="utf-8")):
            with self.subTest(case=case["name"]):
                self.assertEqual(encode(case["input"], format="1.6"), case["encoded"])
                self.assertEqual(json.dumps(decode(case["encoded"])), json.dumps(case["input"]))
        for text in json.loads((SUITE / "rejections.json").read_text(encoding="utf-8")):
            with self.subTest(rejection=text):
                with self.assertRaises(ValueError):
                    decode(text)
                with self.assertRaises(ValueError):
                    rules_for(text)
    def _round_trip(self, value):
        text = encode(value, format="1.6")
        decoded = decode(text)
        self.assertEqual(decoded, value)
        self.assertEqual(json.dumps(decoded, ensure_ascii=False), json.dumps(value, ensure_ascii=False))
        self.assertEqual(encode(decoded, format="1.6"), text)
        return text

    def test_constants_sequences_templates_defaults_and_nullable(self):
        names = ["ada", "ben", "chen", "dara", "eli", "fay", "gus", "hana", "ian", "jules", "kai", "lin"]
        data = {
            "items": [
                {
                    "id": f"ORD-{30001 + i}",
                    "ts": f"2026-10-01T00:{i:02d}:00.000Z",
                    "type": "order",
                    "tags": [],
                    "email": f"{names[i]}@example.com",
                    "mode": "0644" if i % 3 != 0 else "0600",
                    "active": i != 2,
                    "ship": None if i == 1 else {"city": f"City{i}", "zip": f"400{i}"},
                }
                for i in range(12)
            ]
        }
        text = self._round_trip(data)
        self.assertIn("id+=ORD-30001", text)
        self.assertIn("ts+=2026-10-01T00:00:00.000Z,1m", text)
        self.assertIn("type==order", text)
        self.assertIn("tags==[]", text)
        self.assertIn("email~*@example.com", text)
        self.assertIn("mode~06*=44", text)
        self.assertIn("active=true", text)
        self.assertIn("ship?.city\tship.zip", text)
        rules = rules_for(text)
        self.assertIn("Header col==v sets constant v for every row (no cell in rows).", rules)
        self.assertIn("Header col+=s[,d] generates a sequence from s by d (default +1, no cell in rows).", rules)
        self.assertIn("Header col~p*s wraps each cell as p+cell+s text.", rules)
        self.assertIn("Header col=v sets default v for empty cells.", rules)
        self.assertIn("Header a?.b means object a is null when a?.b is null.", rules)

    def test_rejections(self):
        for bad in (
            "[3]\na==\n\n\n",
            "[3]\na+=\n\n\n",
            "[3]\na+=abc\n\n\n",
            "[3]\na+=1,0\n\n\n",
            "[3]\na~noprefix\n1\n2\n3",
            "[3]\na=\n1\n2\n3",
            "[3]\na?.b\ta.c\nnull\t1\nx\t2\ny\t3",
        ):
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError):
                    decode(bad)
                with self.assertRaises(ValueError):
                    rules_for(bad)

    def test_write_profile_v2_compact(self):
        columns: list[WriteColumn] = [
            {"path": "id", "type": "string", "prefix": "item-"},
            {"path": "email", "type": "string", "suffix": "@example.com"},
            {"path": "active", "type": "boolean", "default": True},
            {"path": "note", "type": "string", "nullable": True},
        ]
        prompt = write_prompt(columns, compact=True)
        self.assertIn("---", prompt)
        self.assertIn("omit item-*", prompt)
        self.assertIn("Omit trailing tabs.", prompt)
        answer = "1\tada\n2\tben\t0\tlate\n3\tchen\t1\tnull\n---"
        rows = read_rows(answer, columns, compact=True)
        self.assertEqual(
            rows,
            [
                {"id": "item-1", "email": "ada@example.com", "active": True},
                {"id": "item-2", "email": "ben@example.com", "active": False, "note": "late"},
                {"id": "item-3", "email": "chen@example.com", "active": True, "note": None},
            ],
        )


if __name__ == "__main__":
    unittest.main()
