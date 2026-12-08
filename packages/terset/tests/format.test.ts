import assert from "node:assert/strict";
import { it } from "node:test";
import { decode, encode } from "../src/index.ts";
import { readFileSync } from "node:fs";
import { seededCases } from "./seeded.ts";

it("counts table rows through the public package API", () => {
  const value = { people: [{ name: "Ada" }, { name: "Lin" }] };
  const text = "people[2]:\nname\nAda\nLin";
  assert.equal(encode(value), text);
  assert.deepEqual(decode(text), value);
  assert.throws(() => decode("people[3]:\nname\nAda\nLin"));
});

it("round trips 2,500 seeded keyed and nested roots with exact key order", () => {
  for (const [index, input] of seededCases().entries()) {
    const text = encode(input);
    assert.equal(JSON.stringify(decode(text)), JSON.stringify(input), `seeded case ${index}`);
    assert.equal(encode(decode(text)), text, `seeded case ${index}`);
  }
});

it("uses keyed tables with typed fields and a separate entry key", () => {
  const data = { people: { ada: { id: "007", name: "Ada" }, lin: { id: "true", name: "Lin" } } };
  const text = 'people{2}:\n@key\tid\tname\nada\t"007"\tAda\nlin\t"true"\tLin';
  assert.equal(encode(data, { format: "1.6" }), text);
  assert.deepEqual(decode(text), data);
  assert.deepEqual(decode(encode(data)), data);
});

it("flattens nested columns and quotes literal dotted fields", () => {
  const data = [{ "a.b": 1, a: { b: { c: "Paris" } } }, { "a.b": 2, a: { b: { c: "Rome" } } }];
  const text = '[2]\n"a.b"\ta.b.c\n1\tParis\n2\tRome';
  assert.equal(encode(data), text);
  assert.equal(JSON.stringify(decode(text)), JSON.stringify(data));
});

it("keeps nested objects with missing, empty, dotted or differently ordered keys as JSON", () => {
  for (const rows of [
    [{ address: { city: "Paris" } }, {}],
    [{ address: {} }, { address: {} }],
    [{ address: { "a.b": 1 } }, { address: { "a.b": 2 } }],
    [{ address: { city: "Paris", country: "FR" } }, { address: { country: "IT", city: "Rome" } }],
  ]) {
    const text = encode(rows);
    assert.ok(!text.includes("address.city"));
    assert.equal(JSON.stringify(decode(text)), JSON.stringify(rows));
  }
});

it("uses compact JSON at the exact 1.0 keyed-table byte boundary", () => {
  const map = { k0: { a: 1 }, k1: { b: 1 }, k2: { c: 1 }, k3: { d: 1 }, k4: { e: 1 }, k5: { f: 1 } };
  const fields = ["a", "b", "c", "d", "e", "f"];
  const body = ["@key\t" + fields.join("\t"), ...Object.entries(map).map(([key, row]) =>
    [key, ...fields.map(field => Object.hasOwn(row, field) ? "1" : "")].join("\t"))].join("\n");
  const fallback = `map: ${JSON.stringify(map)}`;
  const candidate = `map{6}:\n${body}`;
  assert.equal(Buffer.byteLength(candidate), Buffer.byteLength(fallback));
  assert.equal(encode({ map }, { format: "1.0" }), fallback);
  assert.ok(encode({ map: { ...map, k0: { a: 1, b: 1 } } }, { format: "1.0" }).startsWith("map{6}:\n"));
  assert.equal(encode({ map }, { format: "1.6" }), "map{6}:\n@key\tname=value\nk0\ta=1\nk1\tb=1\nk2\tc=1\nk3\td=1\nk4\te=1\nk5\tf=1");
  assert.deepEqual(decode(encode({ map })), { map });
});

it("rejects every shared damaged or noncanonical text", () => {
  const texts = JSON.parse(readFileSync(new URL("../../../conformance/rejections.json", import.meta.url), "utf8")) as string[];
  for (const text of texts) assert.throws(() => decode(text), SyntaxError, text);
});
