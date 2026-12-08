import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { decode, encode, rulesFor, type JsonRoot } from "../src/index.ts";

const suite = new URL("../../../conformance/1.4/", import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, suite), "utf8"));
const cases = read("cases.json") as { name: string; input: JsonRoot; encoded: string; encoded13?: string }[];
const rejections = read("rejections.json") as string[];

it("writes numbered conference breaks between full schedule rows", () => {
  const rows = [
    { time: "09:00", room: "Oak", number: 1, session: "Paper maps", track: "Fieldwork", seats: 18 },
    { break_no: 1, number: 2 },
    { time: "10:30", room: "Pine", number: 3, session: "Night skies", track: "Fieldwork", seats: 20 },
    { break_no: 2, number: 4 },
    { time: "13:00", room: "Oak", number: 5, session: "River stones", track: "Geology", seats: 17 },
  ];
  const legacy = encode(rows, { format: "1.3" });
  const text = encode(rows, { format: "1.4" });
  assert.equal(JSON.stringify(decode(encode(rows))), JSON.stringify(rows));
  assert.deepEqual(legacy.split("\n"), [
    "[5]",
    "time\troom\tbreak_no\tnumber\tsession\ttrack\tseats",
    "09:00\tOak\t\t1\tPaper maps\tFieldwork\t18",
    "\t\t1\t2\t\t\t",
    "10:30\tPine\t\t3\tNight skies\tFieldwork\t20",
    "\t\t2\t4\t\t\t",
    "13:00\tOak\t\t5\tRiver stones\tGeology\t17",
  ]);
  assert.deepEqual(text.split("\n"), [
    "[5]",
    "time\troom\tnumber\tsession\ttrack\tseats\tname=value",
    "09:00\tOak\tnumber=1\tPaper maps\tFieldwork\tseats=18",
    "break_no=1\tnumber=2",
    "10:30\tPine\tnumber=3\tNight skies\tFieldwork\tseats=20",
    "break_no=2\tnumber=4",
    "13:00\tOak\tnumber=5\tRiver stones\tGeology\tseats=17",
  ]);
  assert.equal(JSON.stringify(decode(text)), JSON.stringify(rows));
});

for (const { name, input, encoded, encoded13 = encoded } of cases) {
  it("encodes and decodes format 1.4: " + name, () => {
    assert.equal(encode(input, { format: "1.3" }), encoded13);
    assert.equal(JSON.stringify(decode(encoded13)), JSON.stringify(input));
    const decoded = decode(encoded);
    assert.equal(JSON.stringify(decoded), JSON.stringify(input));
    assert.equal(encode(input, { format: "1.4" }), encoded);
    assert.equal(encode(decoded, { format: "1.4" }), encoded);
  });
}

for (const [index, text] of rejections.entries()) {
  it(`rejects noncanonical format 1.4 document ${index + 1}`, () => {
    assert.throws(() => decode(text), SyntaxError, JSON.stringify(text));
    assert.throws(() => rulesFor(text), SyntaxError, JSON.stringify(text));
  });
}

it("keeps full-width positional strings that look like named cells", () => {
  const text = "[3]\ntime\troom\tindex\tsession\tname=value\n09:00\tOak\t1\tMaps\nx=1\ty=2\tz=3\tw=4\tv=5\n12:00\tOak\t3\tSkies";
  const rows = [
    { time: "09:00", room: "Oak", index: 1, session: "Maps" },
    { time: "x=1", room: "y=2", index: "z=3", session: "w=4", v: 5 },
    { time: "12:00", room: "Oak", index: 3, session: "Skies" },
  ];
  assert.equal(JSON.stringify(decode(text)), JSON.stringify(rows));
  assert.equal(encode(rows, { format: "1.1" }), text);
  assert.equal(encode(rows, { format: "1.4" }), encode(rows, { format: "1.3" }));
});

it("matches Python's format 1.4 text and fitted rules", () => {
  const texts = cases.map(({ input }) => encode(input, { format: "1.4" }));
  const script = fileURLToPath(new URL("../../terset-py/tests/rules_parity.py", import.meta.url));
  const python = spawnSync("python3", ["-B", script, "1.4"], { input: JSON.stringify(texts), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  assert.deepEqual(JSON.parse(python.stdout), texts.map(rulesFor));
});
