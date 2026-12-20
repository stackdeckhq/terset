"""Format 1.6 compact column modifiers and Write Profile v2 tests."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "1.6"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import WriteColumn, decode, encode, iter_rows, read_rows, rules_for, write_prompt  # noqa: E402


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
        self.assertIn("col==v is constant for all rows (omitted).", rules)
        self.assertIn("col+=s[,d] generates a sequence by d (default +1, omitted).", rules)
        self.assertIn("col~p*s (or col~p*m*s with left|right) wraps cells as text.", rules)
        self.assertIn("col=v sets blank default v.", rules)
        self.assertIn("a?.b=null sets a to null.", rules)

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

    def test_interior_template_and_sparse_nested(self):
        data = {
            "forecast": [
                {"validTime": "2026-11-17T16:00:00+00:00/PT1H", "loc": {"city": "Porto", "zip": "4050"}},
                {"validTime": "2026-11-17T17:00:00+00:00/PT1H", "loc": {"city": "Lagos", "zip": "1012", "apt": "4B"}},
                {"validTime": "2026-11-17T18:00:00+00:00/PT2H", "loc": {"city": "Osaka", "zip": "5300"}},
                {"validTime": "2026-11-18T00:00:00+00:00/PT3H", "loc": {"city": "Tokyo", "zip": "1000", "apt": "9A"}},
            ]
        }
        text = self._round_trip(data)
        self.assertIn("validTime~2026-11-1*:00:00+00:00/PT*H", text)
        self.assertIn("loc.city\tloc.zip~*\tloc.apt", text)
        self.assertIn("7T16|1", text)

    def test_provisional_rows_before_truncation(self):
        for compact in (False, True):
            for fenced in (False, True):
                eof = False

                def chunks():
                    nonlocal eof
                    if fenced:
                        yield "```tsv\n"
                    yield "pear\n"
                    if fenced:
                        yield "---\n" if compact else "END_ROWS\n"
                    eof = True

                rows = iter_rows(chunks(), [{"path": "label", "type": "string"}], compact=compact)
                self.assertEqual(next(rows), {"label": "pear"})
                self.assertFalse(eof)
                with self.assertRaises(ValueError):
                    next(rows)
                self.assertTrue(eof)

    def test_iter_rows_streaming(self):
        columns: list[WriteColumn] = [
            {"path": "id", "type": "string", "prefix": "item-"},
            {"path": "qty", "type": "number"},
            {"path": "active", "type": "boolean", "default": True},
        ]
        chunks = ["```tsv\n1\t", "10\n2\t", "25\t0\r\n3\t", "5\n---\n", "```\n"]
        self.assertEqual(
            list(iter_rows(chunks, columns, compact=True)),
            [
                {"id": "item-1", "qty": 10, "active": True},
                {"id": "item-2", "qty": 25, "active": False},
                {"id": "item-3", "qty": 5, "active": True},
            ],
        )
        with self.assertRaises(ValueError):
            list(iter_rows(["1\t10\n"], columns, compact=True))


if __name__ == "__main__":
    unittest.main()
