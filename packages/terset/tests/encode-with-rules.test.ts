import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { decode, encode, encodeWithRules, rulesFor, type EncodeOptions, type JsonRoot } from "../src/index.ts";
import { HARD_CASES } from "./hard-cases.ts";
import { expandCase, type SharedCase } from "./shared-recipes.ts";

const root = new URL("../../../", import.meta.url);
const suites = ["", "1.1/", "1.2/", "1.3/", "1.4/", "1.5/", "1.6/", "1.7/"];
const OPTIONS: readonly EncodeOptions[] = [
  {},
  { profile: "compact" },
  { profile: "readable" },
  ...(["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"] as const).map(format => ({ format })),
];

function inputs(): { name: string; value: JsonRoot }[] {
  const found: { name: string; value: JsonRoot }[] = [];
  for (const suite of suites) {
    const cases = JSON.parse(readFileSync(new URL(`conformance/${suite}cases.json`, root), "utf8")) as SharedCase[];
    for (const entry of cases) found.push({ name: `${suite}${entry.name}`, value: expandCase(entry).input });
  }
  for (const entry of HARD_CASES) if (entry.limit === undefined) found.push({ name: entry.name, value: entry.value });
  const rulesCases = JSON.parse(readFileSync(new URL("packages/terset/tests/rules-cases.json", root), "utf8")) as { name: string; text: string }[];
  for (const entry of rulesCases) found.push({ name: `rules: ${entry.name}`, value: decode(entry.text) });
  return found;
}

it("returns the text encode writes and the rules rulesFor reads from it, for every option", () => {
  const all = inputs();
  assert.ok(all.length > 300, `only ${all.length} inputs`);
  for (const { name, value } of all) {
    for (const options of OPTIONS) {
      const label = `${name} ${JSON.stringify(options)}`;
      const text = encode(value, options);
      assert.deepEqual(encodeWithRules(value, options), { text, rules: rulesFor(text) }, label);
    }
  }
});

it("defaults to the compact profile and validates like encode", () => {
  const rows = ["A", "B", "C", "D"].map(name => ({ name, city: "San Francisco" }));
  assert.deepEqual(encodeWithRules(rows), encodeWithRules(rows, { profile: "compact" }));
  assert.deepEqual(Object.keys(encodeWithRules(rows)), ["text", "rules"]);
  assert.throws(() => encodeWithRules(rows, { format: "1.7", profile: "readable" }), TypeError);
  assert.throws(() => encodeWithRules("x" as never), TypeError);
  assert.throws(() => encodeWithRules([Number.NaN]), TypeError);
});
