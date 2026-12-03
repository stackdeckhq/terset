import assert from "node:assert/strict";
import { it } from "node:test";
import { decode, encode } from "../src/index.ts";

it("decodes 5,000 dotted columns without comparing every pair of paths", () => {
  const fields = Object.fromEntries(Array.from({ length: 5_000 }, (_, index) => [`f${index}`, index]));
  const rows = [{ a: fields }, { a: fields }, { a: fields }];
  const text = encode(rows, { format: "1.5" });
  assert.ok(text.startsWith("[3]\na.f0\ta.f1\t"));
  const start = performance.now();
  for (let repeat = 0; repeat < 5; repeat++) assert.deepEqual(decode(text), rows);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 750, `Five decodes took ${elapsed.toFixed(1)} ms; limit is 750 ms.`);
});

it("decodes 20,000 flat and dotted columns within the wide-header bound", () => {
  const fields = Object.fromEntries(Array.from({ length: 20_000 }, (_, index) => [`f${index}`, index]));
  for (const rows of [[fields, fields, fields], [{ a: fields }, { a: fields }, { a: fields }]]) {
    const text = encode(rows);
    const start = performance.now();
    assert.deepEqual(decode(text), rows);
    assert.ok(performance.now() - start < 750);
  }
});

it("chooses a split without walking the sparse row by column grid", () => {
  const rows = Array.from({ length: 20_000 }, (_, index) => ({ [`field_${index}`]: index, shared: index }));
  const start = performance.now();
  const text = encode(rows, { format: "1.3" });
  assert.ok(text.startsWith("[20000]\nname=value\nfield_0=0\tshared=0\n"));
  assert.deepEqual(decode(text), rows);
  assert.ok(performance.now() - start < 2_000);
});

it("encodes and decodes wide child headers at the third child level", () => {
  const rows = [{ id: "a", description: "first" }, { id: "b", description: "second" }];
  const wide = Object.fromEntries(Array.from({ length: 5_000 }, (_, index) => [`field_${index}`, rows]));
  const input = [{ groups: [{ accounts: [wide] }] }, { groups: [] }];
  const start = performance.now();
  const text = encode(input, { format: "1.5" });
  assert.ok(text.startsWith("[2]\ngroups[]\n accounts[]\n  field_0[]\tfield_1[]"));
  assert.deepEqual(decode(text), input);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 2_000, `Wide child round trip took ${elapsed.toFixed(1)} ms; limit is 2,000 ms.`);
});
