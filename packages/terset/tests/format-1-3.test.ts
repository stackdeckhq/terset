import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { decode, encode, rulesFor, type JsonRoot } from "../src/index.ts";

const suite = new URL("../../../conformance/1.3/", import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, suite), "utf8"));
const cases = read("cases.json") as { name: string; input: JsonRoot; encoded: string; encoded12?: string }[];
const rejections = read("rejections.json") as string[];

it("identifies the format 1.3 conformance suite", () => {
  assert.deepEqual(read("manifest.json"), { formatVersion: "1.3" });
});

it("can still pin formats 1.3 and 1.2", () => {
  const rows = [{ event: "deploy", status: "ok" }, { event: "marker" }];
  assert.equal(encode(rows, { format: "1.3" }), "[2]\nevent\tstatus\ndeploy\tok\nmarker\t");
  assert.equal(encode(rows, { format: "1.2" }), "[2]\nevent\tname=value\ndeploy\tstatus=ok\nmarker");
});

for (const { name, input, encoded, encoded12 } of cases) {
  it("encodes and decodes format 1.3: " + name, () => {
    const legacy = encode(input, { format: "1.2" });
    if (encoded12 !== undefined) {
      assert.equal(legacy, encoded12);
      assert.equal(JSON.stringify(decode(encoded12)), JSON.stringify(input));
    }
    assert.equal(encode(input, { format: "1.3" }), encoded);
    const decoded = decode(encoded);
    assert.equal(JSON.stringify(decoded), JSON.stringify(input));
    assert.equal(encode(decoded, { format: "1.3" }), encoded);
    assert.ok(Buffer.byteLength(encoded) <= Buffer.byteLength(legacy));
  });
}

it("rejects every noncanonical format 1.3 document", () => {
  for (const text of rejections) {
    assert.throws(() => decode(text), SyntaxError, JSON.stringify(text));
    assert.throws(() => rulesFor(text), SyntaxError, JSON.stringify(text));
  }
});

it("fits both rules for a table that mixes empty and named cells", () => {
  const mixed = cases.find(({ name }) => name === "the smallest eligible split uses both empty and named cells");
  assert.ok(mixed);
  assert.equal(rulesFor(mixed.encoded), [
    "Tables use tab-separated headers and rows.",
    "Empty cells mean absent.",
    "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent.",
  ].join(" "));
});

it("reads a blank named row as one absent positional cell", () => {
  const field = "x".repeat(100);
  const rows = [{ [field]: "a: 7", a: 1, b: 2, c: 3, d: 4 }, { [field]: 2 }, { [field]: 3 }, { [field]: 4 }, {}];
  const text = `[5]\n${field}\tname=value\n"a: 7"\ta=1\tb=2\tc=3\td=4\n2\n3\n4\n`;
  assert.deepEqual(decode(text), rows);
  assert.equal(encode(rows, { format: "1.3" }), text);
});

it("matches Python's format 1.3 text and fitted rules", () => {
  const texts = cases.map(({ input }) => encode(input, { format: "1.3" }));
  const script = fileURLToPath(new URL("../../terset-py/tests/rules_parity.py", import.meta.url));
  const python = spawnSync("python3", ["-B", script, "1.3"], { input: JSON.stringify(texts), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  assert.deepEqual(JSON.parse(python.stdout), texts.map(rulesFor));
});

it("requires a mixed split to save at least 256 bytes over the 1.2 split", () => {
  for (const length of [127, 128]) {
    const field = "x".repeat(length);
    const rows = [
      { event: "one", [field]: 1, a: 2, b: 3, c: 4, d: 5 },
      { event: "two", [field]: 6 }, { event: "three" }, { event: "four", [field]: 7 }, { event: "five" },
    ];
    const text = encode(rows, { format: "1.3" });
    const mixed = `[5]\nevent\t${field}\tname=value\none\t1\ta=2\tb=3\tc=4\td=5\ntwo\t6\nthree\t\nfour\t7\nfive\t`;
    const legacy = encode(rows, { format: "1.2" });
    assert.equal(Buffer.byteLength(legacy) - Buffer.byteLength(mixed), 2 * length);
    if (length === 128) assert.equal(text, mixed);
    else assert.equal(text, encode(rows, { format: "1.0" }));
  }
});
