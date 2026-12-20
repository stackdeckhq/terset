import assert from "node:assert/strict";
import { it } from "node:test";
import { decode, encode, rulesFor, type EncodeProfile } from "../src/index.ts";
import { leadingIdChildCase } from "./shared-cases.ts";

const rows = ["A", "B", "C", "D"].map(name => ({ name, city: "San Francisco" }));

it("selects canonical text and rules by profile", () => {
  const child = leadingIdChildCase();
  const simple = rows.slice(0, 2);
  for (const value of [rows, simple, child.input]) {
    const compact = encode(value, { profile: "compact" });
    assert.equal(compact, encode(value));
    assert.equal(compact, encode(value, { format: "1.7" }));
    const profile: EncodeProfile = "readable";
    const readable = encode(value, { profile });
    const pinned = encode(value, { format: "1.5" });
    assert.equal(readable, pinned);
    assert.equal(rulesFor(readable), rulesFor(pinned));
    for (const text of [compact, readable]) assert.deepEqual(decode(text), value);
  }
  assert.equal(encode(rows, { format: undefined, profile: "readable" } as never), encode(rows, { format: "1.5" }));
  assert.equal(encode(child.input, { profile: "readable" }), child.encoded);
  assert.match(encode(rows), /city==San Francisco/u);
  assert.doesNotMatch(encode(rows, { profile: "readable" }), /==/u);
  assert.equal(encode(simple), encode(simple, { profile: "readable" }));
});

it("rejects conflicts before invalid options", () => {
  for (const profile of ["compact", "readable", null]) {
    assert.throws(() => encode(rows, { format: "1.7", profile } as never),
      { name: "TypeError", message: "Pass either format or profile, not both." });
  }
  for (const profile of ["small", null, 1]) {
    assert.throws(() => encode(rows, { profile } as never),
      { name: "TypeError", message: 'profile must be "compact" or "readable".' });
  }
  assert.throws(() => encode(rows, { format: null } as never), TypeError);
});
