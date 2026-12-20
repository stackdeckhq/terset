import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { encode, rulesFor, staticRules, type FormatVersion } from "../src/index.ts";
import { fittedRules, type RuleFeature } from "../src/cell-syntax.ts";
import { expandCase, type SharedCase } from "./shared-recipes.ts";
import { sentences17 } from "../src/format17-rules.ts";

const root = new URL("../../../conformance/", import.meta.url);
const expected = JSON.parse(readFileSync(new URL("static-rules.json", root), "utf8")) as Record<FormatVersion | "compact" | "readable", string>;

it("matches cached prompts and encode option errors", () => {
  assert.equal(staticRules(), expected.compact);
  for (const profile of ["compact", "readable"] as const) assert.equal(staticRules({ profile }), expected[profile]);
  for (const invalid of [null, [], "compact", { profile: null }, { format: null }, { format: "2" }, { profile: "short" }, { format: "1.5", profile: "compact" }]) {
    assert.throws(() => staticRules(invalid as never), (error: Error) => {
      assert.throws(() => encode([], invalid as never), error);
      return true;
    });
  }
});

it("covers every fitted feature across all canonical fixtures", () => {
  const scoped: Partial<Record<RuleFeature, string>> = {
    empty: "Blank cells mean absent", defaultCol: "except under col=v", breakRow: "A break row",
    dict: "In a document starting with @dict", json: "Unquoted words in {} and []",
  };
  const inventory = [...fittedRules, ...sentences17];
  for (const format of Object.keys(expected).filter((key) => key.startsWith("1.")) as FormatVersion[]) {
    const prompt = staticRules({ format });
    assert.equal(prompt, expected[format]);
    const path = format === "1.0" ? "cases.json" : format + "/cases.json";
    const cases = JSON.parse(readFileSync(new URL(path, root), "utf8")) as SharedCase[];
    for (const entry of cases) {
      const { name } = entry;
      const { encoded } = expandCase(entry);
      let rest = rulesFor(encoded);
      while (rest) {
        const match = inventory.find(([, sentence]) => rest.startsWith(sentence));
        assert.ok(match, rest);
        const [feature, sentence] = match;
        const alternative = scoped[feature];
        assert.ok(inventory.some(([key, text]) => key === feature && prompt.includes(text)) ||
          (alternative && prompt.includes(alternative)), format + " " + name + " " + feature);
        rest = rest.slice(sentence.length).trimStart();
      }
    }
  }
});
