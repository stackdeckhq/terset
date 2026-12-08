"""Log version 1 runtime conformance and streaming."""

import json
from pathlib import Path
import sys
import unittest

PACKAGE = Path(__file__).resolve().parents[1]
SUITE = PACKAGE.parents[1] / "conformance" / "log"
sys.path.insert(0, str(PACKAGE / "src"))

from terset import (
    LogError, append_log, create_log, encode_rows_stream, format_log_row,
    log_rules_for, read_log, rules_for, slice_log,
)


def _fixture_int(raw: str):
    value = int(raw)
    return value if abs(value) <= 2**53 else float(value)


def load(name, *, preserve_neg_zero=False):
    # Preserve binary64 rounding; keep safe integers as int for json.dumps type checks.
    text = (SUITE / f"{name}.json").read_text(encoding="utf-8")
    return json.loads(text, parse_int=float) if preserve_neg_zero else json.loads(text, parse_int=_fixture_int)


def options(value):
    return {
        "trim_trailing_tabs": value["trimTrailingTabs"],
        "short_booleans": value["shortBooleans"],
    }


class LogTests(unittest.TestCase):
    def test_manifest(self):
        self.assertEqual(load("manifest"), {"profile": "log", "logVersion": "1"})

    def test_shared_cases(self):
        cases = load("cases")
        self.assertEqual(len(cases), 54)
        for case in cases:
            with self.subTest(case=case["name"]):
                log = case["log"]
                parsed = read_log(log)
                columns, opts = case["columns"], options(case["options"])
                self.assertEqual(create_log(columns, opts), parsed.header + "\n")
                self.assertEqual("".join(encode_rows_stream(columns, parsed.records, opts)), log)
                if case["kind"] == "read":
                    self.assertEqual(parsed.records, case["records"])
                    self.assertEqual(
                        json.dumps(parsed.records, separators=(",", ":")),
                        json.dumps(case["records"], separators=(",", ":")),
                    )
                    for actual, expected in zip(parsed.records, case["records"]):
                        self.assert_key_order(actual, expected)
                elif case["kind"] == "append":
                    result = append_log(log, case.get("answer", case.get("records")))
                    self.assertEqual(result, case["expected"])
                    self.assertTrue(result.startswith(log))
                    read_log(result)
                else:
                    self.assertEqual(case["kind"], "slice")
                    result = slice_log(log, case["slice"])
                    self.assertEqual(result, case["expected"])
                    read_log(result)

    def assert_key_order(self, actual, expected):
        self.assertEqual(list(actual), list(expected))
        for key, value in actual.items():
            if isinstance(value, dict):
                self.assert_key_order(value, expected[key])

    def test_shared_rejections(self):
        cases = load("rejections", preserve_neg_zero=True)
        self.assertEqual(len(cases), 136)
        for case in cases:
            with self.subTest(case=case["name"]):
                with self.assertRaises(LogError) as caught:
                    if case["kind"] == "create":
                        create_log(case["columns"], options(case["options"]))
                    elif case["kind"] == "append":
                        append_log(case["log"], case.get("answer", case.get("records")))
                    elif case["kind"] == "slice":
                        slice_log(case["log"], case["slice"])
                    else:
                        self.assertEqual(case["kind"], "read")
                        read_log(case["log"])
                self.assertEqual(caught.exception.code, case["error"])

    def test_exact_rules_and_dispatch(self):
        header = "a.b:string?~id-*=none\tready:boolean\t@log:trim,bool01"
        first = ("The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. "
                 "The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type.")
        expected = " ".join((
            first,
            "An empty cell means absent, unless its column has a default.",
            "A text cell that starts with a double quote is a JSON string.",
            "Header a.b is field b in object a.",
            "path:type? accepts null.",
            "path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.",
            "path:type=v means a blank cell is v.",
            "With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.",
            "With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.",
        ))
        self.assertEqual(log_rules_for(header), expected)
        self.assertEqual(rules_for(header + "\nthis\ris not a canonical row"), expected)
        self.assertEqual(rules_for("n:number\t@log"), first + " Empty cells mean absent.")
        self.assertEqual(rules_for("n:number=0\t@log"), first + " path:type=v means a blank cell is v.")
        for text, code in (("n:number\t@log:oops", "header"), ("n:number\tn:string\t@log", "schema")):
            with self.assertRaises(ValueError) as caught:
                rules_for(text)
            self.assertIsInstance(caught.exception, LogError)
            self.assertEqual(caught.exception.code, code)

    def test_stream_writes_rows_once_on_demand(self):
        columns = [{"path": "message", "type": "string"}, {"path": "ok", "type": "boolean"}]
        opts = {"trim_trailing_tabs": True, "short_booleans": True}
        rows = [{"message": "END_ROWS"}, {}, {"message": "a\tb", "ok": True}]
        pulls = []

        def source():
            for record in rows:
                pulls.append(record)
                yield record

        self.assertEqual(format_log_row(columns, rows[0], opts), '"END_ROWS"')
        self.assertEqual(format_log_row(columns, {}, opts), "")
        header = create_log(columns, opts)
        stream = encode_rows_stream(columns, source(), opts)
        self.assertEqual(next(stream), header)
        self.assertEqual(pulls, [])
        first = next(stream)
        self.assertEqual(first, '"END_ROWS"\n')
        self.assertEqual(pulls, rows[:1])
        self.assertEqual(header + first + "".join(stream), append_log(header, rows))
        self.assertEqual(pulls, rows)

    def test_integer_defaults_and_stream_rejection_midway(self):
        parsed = read_log("n:number=5\tm:number?=0\t@log\n\t\n7\t0.5\n")
        self.assertEqual(
            json.dumps(parsed.records, separators=(",", ":")),
            '[{"n":5,"m":0},{"n":7,"m":0.5}]',
        )
        self.assertIs(type(parsed.columns[0]["default"]), int)
        self.assertIs(type(parsed.columns[1]["default"]), int)

        columns = [{"path": "n", "type": "number"}]
        bad_stream = encode_rows_stream(columns, [{"n": 1}, {"n": "bad"}, {"n": 2}])
        self.assertEqual(next(bad_stream), "n:number\t@log\n")
        self.assertEqual(next(bad_stream), "1\n")
        with self.assertRaises(LogError) as caught:
            next(bad_stream)
        self.assertEqual(caught.exception.code, "record")
        with self.assertRaises(StopIteration):
            next(bad_stream)
