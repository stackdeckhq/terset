"""Format 1.7 regression and JavaScript parity tests."""

from pathlib import Path
import json
import re
import shutil
import subprocess
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
ROOT = PACKAGE.parents[1]
sys.path.insert(0, str(PACKAGE / "src"))

from terset import decode, encode, rules_for  # noqa: E402
from terset._format17 import estimate_tokens, expand_dict, inline_text, rules17  # noqa: E402
from terset._terset import _json  # noqa: E402


WORDS = ["alpha", "beta", "gamma", "delta", "omega", "sigma", "kappa", "theta"]
PATH_ROOTS = ["packages/dashboard-widgets", "services/authentication-gateway", "libraries/observability-tracing"]
PATHS = [
    {
        "path": f"{PATH_ROOTS[i % 3]}/src/{'components' if i % 2 else 'handlers'}/file{i * 7 % 40}.ts",
        "owner": f"{PATH_ROOTS[(i + 1) % 3]} maintainers",
        "size": i * 131 % 977,
    }
    for i in range(40)
]
ORDERS = [
    {
        "order": f"o{i * 11 % 31}",
        "items": [
            {
                "index": i * 2 + j,
                "fulfillment_method_for_current_order": "main" if (i + j) % 3 == 0 else f"u{i * 25 + j}",
                "customer_identifier_for_shipping": f"b{(i * 15 + j * j) % 51}",
            }
            for j in range(5)
        ],
    }
    for i in range(4)
]
MIXED = {
    "rows": [
        {"index": i, "a": [i, i * i, True], "b": [f"a{i}", f"b{i}", f"c{i}", f"d{i}"]}
        for i in range(45)
    ],
}
PRICING_ROWS = [{"user": {"name": "u0"}, "city": "c0"}, {"user": {"name": "u1"}, "city": "c1"}]


def stamp(i, tail):
    return f"2026-0{1 + i % 9}-{10 + i * 7 % 18}T{10 + i % 13}:{10 + i * 11 % 49}:{10 + i * 5 % 49}{tail}"


def iso_rows(stamps):
    return [{"id": i * 7 + 3, "name": f"n{i * 13 % 17}", "at": at} for i, at in enumerate(stamps)]


def cost17(text):
    return estimate_tokens(text) + estimate_tokens(rules_for(text))


class Format17Tests(unittest.TestCase):
    def round_trip(self, value):
        text = encode(value, format="1.7")
        self.assertEqual(_json(decode(text)), _json(value), text)
        rules_for(text)
        return text

    def reject(self, text, message=None):
        for reader in (decode, rules_for):
            with self.subTest(reader=reader.__name__, text=text):
                with self.assertRaisesRegex(ValueError, message or "."):
                    reader(text)

    def test_version_option_and_default(self):
        rows = [{"a": 1, "b": "x"}, {"a": 2, "b": "y"}]
        self.assertEqual(encode(rows), encode(rows, format="1.7"))
        self.assertEqual(len(decode(encode(rows, format="1.6"))), 2)
        with self.assertRaises(TypeError):
            encode(rows, format="1.8")
        self.round_trip(rows)

    def test_inline_nested_values(self):
        value = {
            "app": {
                "server": {"host": "0.0.0.0", "port": 8080, "tags": ["alpha", "beta"]},
                "zones": {"east": WORDS, "west": WORDS[2:], "main": {"mode": "fast", "tier": "gold"}},
            },
        }
        text = self.round_trip(value)
        self.assertIn("{host:0.0.0.0,port:8080,tags:[alpha,beta]}", text)
        self.assertIn("Unquoted", rules_for(text))

    def test_inline_rule_must_pay_for_itself(self):
        text = self.round_trip({"app": {"port": 8080, "on": True}})
        self.assertNotIn("Unquoted", rules_for(text))

    def test_inline_root_array(self):
        pad = [f"w{i}" for i in range(100)]
        value = [89, "alpha", True, None, 2.5, "true", "01", "null", "a,b", "a:b", "", [], {},
                 {"": 1, "x y": "p q"}, " pad", "{x}", "[y]", "-0", "1e5", "Infinity", 'say "hi"',
                 *pad]
        text = self.round_trip(value)
        self.assertTrue(text.startswith('[89,alpha,true,null,2.5,"true","01","null","a,b","a:b","",[],{}'), text)
        self.assertEqual(decode(text), value)
        self.assertIn("true, false, null and numbers keep their types.", rules_for(text))

    def test_inline_special_keys_controls_and_surrogates(self):
        special = {"__proto__": {"constructor": "x", "prototype": ["y", "z"]},
                   "t": ["a\tb", "c\nd", "e\rf", "\ud800", "g"]}
        back = decode(self.round_trip(special))
        self.assertIn("__proto__", back)
        self.assertIs(type(back), dict)

    def test_reject_noncanonical_inline(self):
        pad = [f"w{i}" for i in range(100)]
        text = self.round_trip({"a": {"b": ["x", "y"], "c": 1, "d": WORDS,
                                      "e": {"f": "fast", "g": "gold", "h": pad}}})
        for source, target in (
            ("[x,y]", '["x",y]'), ("c:1", "c:1.0"), ("c:1", "c:01"), ("{b:", "{ b:"),
            ("[x,y]", "[x,y,]"), ("c:1,", "c:1,c:2,"), ("f:fast", 'f:"fast"'),
        ):
            bad = text.replace(source, target, 1)
            self.assertNotEqual(bad, text)
            self.reject(bad)

    def test_reject_inline_depth_over_500(self):
        self.reject("a: " + "[" * 600 + "x" + "]" * 600, "depth")

    def test_pack_utc_milliseconds(self):
        text = self.round_trip(iso_rows(stamp(i, f".{100 + i * 37}Z") for i in range(12)))
        self.assertRegex(text, r"at@2026-0#-##T##:##:##\.###Z")
        self.assertIn("# in", rules_for(text))

    def test_iso_sequence_supports_year_zero(self):
        rows = [{"i": i * 7 % 23, "at": f"0000-01-01T00:00:{1 + i // 10:02}.{1 + i * 100 % 1000:03}Z"}
                for i in range(20)]
        text = self.round_trip(rows)
        self.assertTrue(text.startswith("[20]\ni\tat+=0000-01-01T00:00:01.001Z,100ms"), text)

    def test_iso_sequence_can_cross_into_an_extended_year(self):
        rows = iso_rows([
            "9999-12-31T23:59:59.998Z", "9999-12-31T23:59:59.999Z", "+010000-01-01T00:00:00.000Z",
        ])
        text = self.round_trip(rows)
        self.assertIn("at+=9999-12-31T23:59:59.998Z,1ms", text)

    def test_iso_offsets_long_fractions_dates_and_absent_cells(self):
        offsets = iso_rows(stamp(i, f".{123456 + i}+05:30") for i in range(10))
        self.assertIn("@", self.round_trip(offsets))
        dates = iso_rows(f"20{10 + i}-0{1 + i % 9}-1{i % 10}" for i in range(10))
        self.round_trip(dates)
        sparse = [
            {"id": i, "n": f"q{i}", **({"at": stamp(i, "-08:00")} if i % 3 else {})}
            for i in range(10)
        ]
        self.round_trip(sparse)

    def test_reject_wrong_iso_digit_count(self):
        text = self.round_trip(iso_rows(stamp(i, "Z") for i in range(12)))
        lines = text.split("\n")
        lines[2] = re.sub(r"\t([0-9]+)$", r"\t\g<1>0", lines[2])
        bad = "\n".join(lines)
        self.assertNotEqual(bad, text)
        self.reject(bad, "Invalid packed ISO cell")

    def test_dictionary_and_literal_markers(self):
        text = self.round_trip(PATHS)
        self.assertTrue(text.startswith("@dict "), text[:200])
        self.assertIn("^0", rules_for(text))
        caret_rows = [*PATHS, {"path": "^0 and ^^ and @dict", "owner": "x^y", "size": 1}]
        text = self.round_trip(caret_rows)
        self.assertIn("^^0 and ^^^^ and @dict", text)

    def test_reject_dictionary_indices_and_unescaped_markers(self):
        text = self.round_trip(PATHS)
        for marker in ("^z", "^", "^0^"):
            bad = text.replace("^0", marker, 1)
            self.assertNotEqual(bad, text)
            self.reject(bad, "Invalid dictionary reference")

    def test_minority_default_remains_explicit(self):
        rows = [{"id": i, "name": f"repo{i * 7 % 20}x", "branch": "main" if i % 2 == 0 else f"b{i}"} for i in range(20)]
        self.assertNotIn("branch=main", self.round_trip(rows).split("\n")[1])

    def test_dominant_default_and_blank_rules(self):
        rows = [
            {"id": f"u{i * 7 % 20}k", "status": f"s{i}" if i % 7 == 0 else "active",
             **({"note": f"n{i}"} if i % 4 else {})}
            for i in range(20)
        ]
        text = self.round_trip(rows)
        self.assertIn("status=active", text)
        self.assertIn("blank", rules_for(text).lower())

    def test_dotted_header_rule(self):
        rows = [
            {"id": i * 3 + 1, "user": {"name": f"u{i * 5 % 7}", "age": 20 + i * 7 % 11},
             "at": f"2026-0{1 + i % 9}-1{i % 10}T1{i % 10}:2{i * 3 % 10}:3{i * 7 % 10}Z"}
            for i in range(12)
        ]
        text = self.round_trip(rows)
        self.assertIn("@", text)
        self.assertIn("nested field b inside", rules_for(text))

    def test_small_config_byte_budget(self):
        config = {"environment": "staging", "version": "1.5.4",
                  "database": {"host": "db.internal", "port": 5432, "pool": {"min": 2, "max": 14}},
                  "flags": ["a", "b"]}
        text = self.round_trip(config)
        self.assertLess(len(text.encode()) + len(rules_for(text).encode()), len(_json(config).encode()) + 40)

    def test_dictionary_term_size_is_checked_before_expansion(self):
        for term in ("a" * 257, "𐐀" * 128 + "a"):
            self.reject(f"@dict {_json([term])}\nx: ^0^z", "Invalid dictionary entry")
        for term in ("a" * 256, "𐐀" * 128):
            self.assertEqual(expand_dict(f"@dict {_json([term])}\nx: ^0^^"), "x: " + term + "^")
        term = "𐐀" * 128
        rows = [{"x": f"{chr(65 + i)}!{term}^{i * 7 % 13}?"} for i in range(12)]
        self.assertTrue(self.round_trip(rows).startswith("@dict " + _json([term]) + "\n"))

    def test_child_header_excludes_minority_defaults(self):
        for value in (ORDERS, {"orders": ORDERS}):
            text = self.round_trip(value)
            self.assertNotRegex(text, r"fulfillment_method_for_current_order=main|\tindex=4|(?m:^index=4)")

    def test_large_child_blocks(self):
        # Exercise a child block larger than a JavaScript argument list through the public codec.
        rows = [{"group": "a", "items": [{"value": j} for j in range(130_000)]},
                {"group": "b", "items": [{"value": 130_000}]}]
        text = encode(rows, format="1.7")
        self.assertIn("items[]", text.split("\n", 2)[1])
        self.assertEqual(decode(text), rows)

    def test_template_counts_astral_characters_as_utf16(self):
        rows = [{"i": i * 7 % 25, "v": f"pre{chr(65 + i % 24)}😀😀{chr(97 + i * 5 % 24)}"} for i in range(25)]
        text = self.round_trip(rows)
        self.assertTrue(text.startswith("[25]\ni\tv~pre*😀😀*\n0\tA|a"), text)
        self.assertIn("col~p*s (or col~p*m*s with left|right) wraps cells as text.", rules_for(text))

    def test_mixed_iso_shapes_keep_compact_table(self):
        stamps = ["2026-03-05T12:34:56.123456789", "2026-01-15T12:34:56.987+05:30", "2026-06-21T12:34:56.345+05:30"]
        rows = [{"at": stamps[i % 3], "city": f"c{i * 3 % 23}"} for i in range(18)]
        text = self.round_trip(rows)
        self.assertRegex(text, r"^(?:@dict .*\n)?\[18\]\n")
        self.assertLessEqual(cost17(text), 261)

    def test_inline_rule_covers_pure_and_mixed_nested_cells(self):
        pure = [
            {"salary": 1800 + i * 73 % 109,
             "meta": [True, f"f{i}", f"b{i}", f"z{i}"] if i % 2 else [f"a{i}", f"d{i}", f"g{i}", f"h{i}"],
             "where": "us" if i % 3 else "uk"}
            for i in range(45)
        ]
        pure_text = self.round_trip(pure)
        self.assertTrue("[a0,d0,g0,h0]" in pure_text or pure_text.startswith("@dict"), pure_text)
        mixed_text = self.round_trip(MIXED)
        self.assertIn("[0,0,true]", mixed_text)
        self.assertIn("[a0,b0,c0,d0]", mixed_text)
        for text in (pure_text, mixed_text):
            rules = rules_for(text)
            self.assertNotIn("Nested cells use JSON", rules)
            self.assertIn("true, false, null and numbers", rules)

    def test_candidate_prices_match_public_rules(self):
        text = self.round_trip(PRICING_ROWS)
        inline = inline_text(PRICING_ROWS)
        inline_cost = estimate_tokens(inline) + estimate_tokens(rules17({"inline"}))
        old_table_cost = estimate_tokens(text) + estimate_tokens(rules17({"table", "nested"}))
        self.assertTrue(text.startswith("[2]\nuser.name\tcity\n"), text)
        self.assertLess(cost17(text), inline_cost)
        self.assertGreater(old_table_cost, inline_cost)

    def test_inline_rejects_nonfinite_and_negative_zero(self):
        for token in ("1e999", "-0", "-0.0", "-1e-999", "NaN", "Infinity"):
            self.reject(f"[alpha,{token}]")
        for number in (-0.0, float("inf"), float("nan")):
            with self.assertRaises(TypeError):
                encode(["alpha", number], format="1.7")
        self.assertIs(type(decode(self.round_trip([1, "alpha"]))[0]), int)
        self.assertIs(type(decode(self.round_trip([1.25, "alpha"]))[0]), float)

    def test_inline_words_starting_with_json_constants(self):
        rows = [
            {"id": i, "tags": [["NaNoWriMo", f"d{i}", f"c{i}"], ["InfinityLoop", f"e{i}", f"k{i}"]]}
            for i in range(25)
        ]
        text = self.round_trip(rows)
        self.assertIn("[NaNoWriMo,d0,c0]", text)
        self.assertIn("[InfinityLoop,e0,k0]", text)
        self.assertIn("true, false, null and numbers", rules_for(text))
        for bad in ("NaN", "Infinity", "-Infinity"):
            self.reject(f"[2]\na\tb\n1\t{bad}\n2\tx")

    def test_shared_conformance_suite(self):
        suite = ROOT / "conformance" / "1.7"
        if not suite.is_dir():
            self.skipTest("Shared Format 1.7 conformance fixtures are absent.")
        manifest = json.loads((suite / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["formatVersion"], "1.7")
        for case in json.loads((suite / "cases.json").read_text(encoding="utf-8")):
            with self.subTest(case=case["name"]):
                self.assertEqual(self.round_trip(case["input"]), case["encoded"])
                if "rules" in case:
                    self.assertEqual(rules_for(case["encoded"]), case["rules"])
        for text in json.loads((suite / "rejections.json").read_text(encoding="utf-8")):
            self.reject(text)

    def test_live_javascript_parity(self):
        node = shutil.which("node")
        if node is None or int(subprocess.check_output([node, "-p", "process.versions.node.split('.')[0]"])) < 24:
            self.skipTest("Node 24 is required for live JavaScript parity.")
        benchmark = ROOT / "apps/site/src/data/count-cases.json"
        cases = [(case["name"], case["data"]) for case in json.loads(benchmark.read_text(encoding="utf-8"))["cases"]]
        self.assertEqual(len(cases), 11)
        cases += [
            ("mixed JSON and inline", MIXED),
            ("ISO offsets and long fractions", iso_rows(stamp(i, f".{123456 + i}+05:30") for i in range(10))),
            ("carets", [*PATHS, {"path": "^0 and ^^ and @dict", "owner": "x^y", "size": 1}]),
            ("256-unit term", [{"x": f"{chr(65 + i)}!{'𐐀' * 128}^{i * 7 % 13}?"} for i in range(12)]),
            ("257-unit term", [{"x": f"{chr(65 + i)}!{'𐐀' * 128}a^{i * 7 % 13}?"} for i in range(12)]),
            ("Unicode numbers and whitespace", [f"𐐀𐐁/Ⅻ²/alpha\ufeffβ\xa0𐐀𐐁/Ⅻ²/alpha\u0085{i}" for i in range(12)]),
            ("Unicode 17 categories", [f"{chr(0x1E6C0) * 50}/{chr(0x11BF0) * 7}^{i}" for i in range(12)]),
            ("surrogates and numbers", {"t": [{"𐐀": "a\ud800b", "\udfff": [0.0000001, 1e21, 2**65]}] * 4}),
            ("child minority defaults", {"orders": ORDERS}),
            ("legacy rule pricing", PRICING_ROWS),
            ("candidate ties", [{"i": i * 7 % 4, "v": f"😀{chr(65 + i)}a b c{chr(97 + i * 5)}postsuffix"}
                                for i in range(4)]),
            ("inline constant prefixes", [
                {"id": i, "tags": [["NaNoWriMo", "draft", f"ch{i}"], ["InfinityLoop", "edit", f"ch{i}"]]}
                for i in range(6)
            ]),
        ]
        script = """
import { readFileSync } from "node:fs";
import { decode, encode, rulesFor } from "./packages/terset/src/index.ts";
const cases = JSON.parse(readFileSync(0, "utf8"));
console.log(JSON.stringify(cases.map(([name, value]) => {
  const text = encode(value, { format: "1.7" });
  return { name, text, decoded: JSON.stringify(decode(text)), rules: rulesFor(text) };
})));
"""
        result = subprocess.run([node, "--input-type=module", "-e", script], cwd=ROOT,
                                input=json.dumps(cases), capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stderr)
        reference = json.loads(result.stdout)
        self.assertEqual(len(reference), len(cases))
        for (name, value), expected in zip(cases, reference):
            with self.subTest(case=name):
                text = self.round_trip(value)
                self.assertEqual(expected["name"], name)
                self.assertEqual(text.encode("utf-8"), expected["text"].encode("utf-8"))
                self.assertEqual(_json(decode(expected["text"])), expected["decoded"])
                self.assertEqual(rules_for(expected["text"]), expected["rules"])

    def test_header_collision_and_nullable_break_regressions(self):
        cases = [
            ("comma in sequence start", [{"qty": (i * i) % 83, "name": f"item7,{i + 2}"} for i in range(30)]),
            ("asterisk in template default", [{"qty": (i * i) % 83, "name": "abc_a*b_end" if i % 3 else f"abc_hello{i}_end"} for i in range(30)]),
            ("leading equals in default", [{"qty": (i * i) % 83, "name": "=paid" if i % 3 else f"u{i}"} for i in range(30)]),
            ("name=value final column default", [{"qty": (i * i) % 83, "name": "value" if i % 3 else f"u{i}"} for i in range(30)]),
            ("quoted equals child header", [
                {"a=b": i * i, "items": [{"label": "holding", "amount": (i + j * j) % 19} for j in range(6)], **({"type": 1} if i else {})}
                for i in range(2)
            ]),
            ("nullable nested with sparse break candidate", {
                "1": [{"k~": f"https://x.io/item/{14 + i * 7}/view"} for i in range(6)],
                "id": [
                    {"tags": {"x": 0, "y": None}},
                    {"x=y": 0, "tags": {"x": 0, "y": 0}},
                    {"x=y": 0, "tags": None},
                    {"b": []},
                ],
            }),
        ]
        for label, value in cases:
            for fmt in ("1.6", "1.7"):
                with self.subTest(case=label, format=fmt):
                    text = encode(value, format=fmt)
                    self.assertEqual(decode(text), value)
                    rules_for(text)


if __name__ == "__main__":
    unittest.main()
