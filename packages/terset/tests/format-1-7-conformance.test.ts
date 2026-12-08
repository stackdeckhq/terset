import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { decode, encode, rulesFor, type JsonRoot } from "../src/index.ts";

interface SharedCase {
  name: string;
  input: JsonRoot;
  encoded: string;
}

const suiteDir = new URL("../../../conformance/1.7/", import.meta.url);
const sharedCases = JSON.parse(readFileSync(new URL("cases.json", suiteDir), "utf8")) as SharedCase[];
const sharedRejections = JSON.parse(readFileSync(new URL("rejections.json", suiteDir), "utf8")) as string[];

const TABLES = "Tables use tab-separated headers and rows.";
const SEQUENCE = "col+=s[,d] generates a sequence by d (default +1, omitted).";
const TEMPLATE = "col~p*s writes each cell as p+cell+s.";
const TEMPLATE_MID = "col~p*m*s splits a cell at | and writes p+left+m+right+s.";
const NESTED = "Header a.b is nested field b inside object a, not a field named a.b.";
const ISO = "col@mask fills each # in mask with the cell's next digit.";
const INLINE = "Unquoted words in {} and [] are strings; true, false, null and numbers keep their types.";
const DICT = "@dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^.";
const BLANK_WITH_DEFAULT = "Blank cells mean absent, except under col=v, where they mean v.";
const DEFAULT = "col=v gives blank cells the value v.";
const NAMED = "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent.";
const JSON_CELLS = "Nested cells use JSON.";

const expectedRules: Readonly<Record<string, string>> = {
  "inline nested objects": INLINE,
  "inline root array with lookalike strings": INLINE,
  "small object stays strict JSON": "",
  "plain table stays legacy": TABLES,
  "two rows stay legacy": `${TABLES} Header a.b is field b in object a.`,
  "json cells stay json": `${TABLES} ${JSON_CELLS}`,
  "dotted headers with iso packing": [TABLES, NESTED, SEQUENCE, TEMPLATE, ISO].join(" "),
  "iso packing utc millis": [TABLES, SEQUENCE, ISO].join(" "),
  "iso packing with absent cells": [TABLES, "Empty cells mean absent.", SEQUENCE, ISO].join(" "),
  "iso with default and blanks": [TABLES, BLANK_WITH_DEFAULT, TEMPLATE, ISO].join(" "),
  "dictionary of path roots": [TABLES, SEQUENCE, TEMPLATE, TEMPLATE_MID, DICT].join(" "),
  "dictionary in object lines": DICT,
  "dictionary with twelve entries": `${TABLES} ${DICT}`,
  "templates without minority default": `${TABLES} ${TEMPLATE}`,
  // A blank resolved by a default is not an empty cell.
  "iso with default and no absent cells": [TABLES, DEFAULT, ISO].join(" "),
  "inline named-only table": [TABLES, NAMED, SEQUENCE, INLINE].join(" "),
  "mixed json and inline cells": [TABLES, SEQUENCE, INLINE].join(" "),
  "dictionary entry of 256 utf-16 units": DICT,
  "dictionary skips a 257 unit entry": "",
};

const differsFrom16 = [
  "inline nested objects",
  "inline beats a keyed table",
  "inline root array with lookalike strings",
  "inline special keys and escapes",
  "json cells without minority default",
  "dotted headers with iso packing",
  "iso packing utc millis",
  "iso packing offset and long fraction",
  "iso packing date only",
  "iso packing with absent cells",
  "iso packing keeps shared digits",
  "dictionary of path roots",
  "dictionary escapes carets",
  "dictionary in object lines",
  "dictionary with twelve entries",
  "templates without minority default",
  "fifty percent stays explicit",
  "two of three stays explicit",
  "iso with default and blanks",
  "child table minority stays explicit",
  "inline named-only table",
  "iso with default and no absent cells",
  "dictionary entry of 256 utf-16 units",
  "mixed json and inline cells",
];

function findCase(name: string): SharedCase {
  const found = sharedCases.find(entry => entry.name === name);
  assert.ok(found, `missing shared case ${name}`);
  return found;
}

it("reads the conformance/1.7/ manifest", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", suiteDir), "utf8")) as { formatVersion: string };
  assert.equal(manifest.formatVersion, "1.7");
  assert.equal(new Set(sharedCases.map(entry => entry.name)).size, sharedCases.length, "case names are unique");
});

it("passes the shared conformance/1.7/ cases", () => {
  for (const { name, input, encoded } of sharedCases) {
    assert.equal(encode(input, { format: "1.7" }), encoded, name);
    const decoded = decode(encoded);
    assert.equal(JSON.stringify(decoded), JSON.stringify(input), `${name}: decode`);
    assert.equal(encode(decoded, { format: "1.7" }), encoded, `${name}: deterministic`);
    assert.doesNotThrow(() => rulesFor(encoded), `${name}: rules`);
  }
});

it("rejects every shared conformance/1.7/ rejection in decode and rulesFor", () => {
  for (const text of sharedRejections) {
    assert.throws(() => decode(text), SyntaxError, text.slice(0, 80));
    assert.throws(() => rulesFor(text), SyntaxError, text.slice(0, 80));
  }
});

it("writes the fitted rules for each 1.7 feature", () => {
  for (const [name, rules] of Object.entries(expectedRules)) {
    assert.equal(rulesFor(findCase(name).encoded), rules, name);
  }
  for (const { name, encoded } of sharedCases) {
    const rules = rulesFor(encoded);
    if (rules.includes(INLINE)) assert.ok(!rules.includes(JSON_CELLS), `${name}: inline replaces the JSON sentence`);
    assert.equal(rules.includes(DICT), encoded.startsWith("@dict "), `${name}: dictionary sentence`);
  }
});

it("keeps 1.6 as the default format and changes only the listed cases", () => {
  for (const { name, input, encoded } of sharedCases) {
    const legacy = encode(input, { format: "1.6" });
    assert.equal(encode(input), legacy, `${name}: default is 1.6`);
    assert.equal(legacy !== encoded, differsFrom16.includes(name), `${name}: differs from 1.6`);
  }
  for (const name of differsFrom16) findCase(name);
});

it("pins the 64-row and 63-row compact savings boundary", () => {
  // 64 rows add 64 to savedBytes, so the 1.6 text wins without the 32-byte document check.
  const wide = findCase("compact savings boundary 64 rows");
  assert.ok(wide.encoded.startsWith("[64]\nvalue~*\n0\n1\n"), wide.encoded.slice(0, 40));
  assert.equal(wide.encoded, encode(wide.input, { format: "1.6" }));
  assert.notEqual(wide.encoded, encode(wide.input, { format: "1.5" }));
  // 63 rows save only 2 document bytes, so the 1.5 text stays.
  const narrow = findCase("compact savings boundary 63 rows");
  assert.ok(narrow.encoded.startsWith('[63]\nvalue\n"0"\n"1"\n'), narrow.encoded.slice(0, 40));
  assert.equal(narrow.encoded, encode(narrow.input, { format: "1.5" }));
});

// cases.json cannot carry this input: inside the case file it sits at JSON depth
// 502, past the 500 limit that conforming JSON readers may apply to fixtures.
it("accepts inline framing with a leaf at depth 500 and rejects depth 501", () => {
  const colors = ["red", "green", "blue", "cyan", "magenta", "yellow", "black", "white", "orange", "purple", "pink",
    "brown", "gray", "navy", "teal", "olive", "maroon", "lime", "aqua", "silver", "gold", "coral"];
  let deep: JsonRoot = [...colors, ...colors.map(color => `${color}1`)];
  for (let depth = 0; depth < 498; depth++) deep = [deep];
  const input = { a: deep };
  const text = encode(input, { format: "1.7" });
  assert.ok(text.startsWith(`a: ${"[".repeat(499)}red,green,`), text.slice(0, 20));
  assert.equal(JSON.stringify(decode(text)), JSON.stringify(input));
  assert.equal(rulesFor(text), INLINE);
  const deeper = `${text.replace("a: [", "a: [[")}]`;
  assert.ok(sharedRejections.includes(deeper), "shared rejection matches");
  assert.throws(() => decode(deeper), { name: "SyntaxError", message: "Maximum JSON depth is 500." });
});
