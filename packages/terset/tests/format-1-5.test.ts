import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { decode, encode, rulesFor, type JsonRoot } from "../src/index.ts";
import { seededChildCases } from "./seeded.ts";

const suite = new URL("../../../conformance/1.5/", import.meta.url);
const script = fileURLToPath(new URL("../../terset-py/tests/rules_parity.py", import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, suite), "utf8"));
const cases = read("cases.json") as { name: string; input: JsonRoot; encoded: string; encoded14?: string }[];
const rejections = read("rejections.json") as string[];
const childRule = "For each field[] column, the shared header follows one space deeper, and child rows at that depth replace their parent’s list cell.";
const tagRule = "With several child columns, a tab and space mark the child field before its rows.";

for (const { name, input, encoded, encoded14 } of cases) {
  it("encodes and decodes format 1.5: " + name, () => {
    const previous = encode(input, { format: "1.4" });
    assert.equal(encode(input), previous);
    if (encoded14 !== undefined) assert.equal(previous, encoded14);
    else assert.ok(Buffer.byteLength(previous) - Buffer.byteLength(encoded) >= 256);
    assert.equal(encode(input, { format: "1.5" }), encoded);
    const decoded = decode(encoded);
    assert.deepEqual(decoded, input);
    assert.equal(JSON.stringify(decoded), JSON.stringify(input));
    assert.equal(encode(decoded, { format: "1.5" }), encoded);
  });
}

for (const [index, text] of rejections.entries()) {
  it(`rejects noncanonical format 1.5 document ${index + 1}`, () => {
    assert.throws(() => decode(text), SyntaxError);
    assert.throws(() => rulesFor(text), SyntaxError);
  });
}

it("fits the child and tag rules to the syntax used", () => {
  const first = rulesFor(cases[0]!.encoded);
  assert.ok(first.includes(childRule));
  assert.ok(first.includes("Empty cells mean absent."));
  assert.ok(first.includes("Nested cells use JSON."));
  assert.ok(!first.includes(tagRule));
  assert.ok(rulesFor(cases[1]!.encoded).endsWith(childRule + " " + tagRule));
  assert.equal(rulesFor(cases[4]!.encoded), [
    "Tables use tab-separated headers and rows.",
    "Nested cells use JSON.",
    "A leading bare id header marks string IDs.",
    "name{N} has N entries; the @key column holds each entry's key and is not a field.",
    childRule,
  ].join(" "));
  assert.equal(rulesFor(cases[5]!.encoded), "Tables use tab-separated headers and rows. Nested cells use JSON.");
});

it("matches Python's format 1.5 bytes, fitted rules and rejection messages", () => {
  const texts = cases.map(({ encoded }) => encoded);
  const python = spawnSync("python3", ["-B", script, "1.5"], { input: JSON.stringify(texts), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  assert.deepEqual(JSON.parse(python.stdout), texts.map(rulesFor));
  const failures = spawnSync("python3", ["-B", script, "--rejections"], { input: JSON.stringify(rejections), encoding: "utf8" });
  assert.equal(failures.status, 0, failures.stderr);
  const messages: unknown = JSON.parse(failures.stdout);
  assert.ok(Array.isArray(messages));
  assert.equal(messages.length, rejections.length);
  for (const [index, text] of rejections.entries()) {
    const message: unknown = messages[index];
    assert.ok(typeof message === "string");
    assert.throws(() => decode(text), { name: "SyntaxError", message });
  }
});

it("matches Python's format 1.5 bytes and fitted rules for seeded child documents", () => {
  const inputs = seededChildCases();
  const python = spawnSync("python3", ["-B", script, "--encode-1.5"], { input: JSON.stringify(inputs), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const results: unknown = JSON.parse(python.stdout);
  assert.ok(Array.isArray(results));
  assert.equal(results.length, inputs.length);
  const mismatches = inputs.flatMap((input, index) => {
    const text = encode(input, { format: "1.5" });
    const result: unknown = results[index];
    if (!Array.isArray(result) || result.length !== 2 || result[0] !== text || result[1] !== rulesFor(text)) return [index];
    return [];
  });
  assert.deepEqual(mismatches, [], "Seeded cases with differing text or rules");
});
