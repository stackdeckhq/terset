import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import * as terset from "../src/index.ts";
import type { JsonObject, WriteColumn } from "../src/index.ts";

const suite = new URL("../../../conformance/write-profile/", import.meta.url);
const read = (name: string): unknown => JSON.parse(readFileSync(new URL(name, suite), "utf8"));
const { readRows, writePrompt } = terset;

interface Answer {
  name: string;
  columns: WriteColumn[];
  text: string;
}
interface Case extends Answer { records: JsonObject[] }
interface Rejection extends Answer { invalidColumns?: true }

it("matches boolean prompts and accepted cells for every option pair", () => {
  const prompts = read("boolean-prompts.json") as { full: string; compact: string };
  const columns = [{ path: "active", type: "boolean", default: false }] as const;
  for (const compact of [false, true]) {
    for (const shortBooleans of [false, true]) {
      const options = { compact, shortBooleans };
      const template = compact ? prompts.compact : prompts.full;
      assert.equal(writePrompt(columns, options), template.replace("{boolean}", shortBooleans ? "1/0" : "true or false"));
      const readCell = (cell: string) => readRows(cell + "\n" + (compact ? "---" : "END_ROWS"), columns, options);
      for (const active of [true, false]) {
        assert.deepEqual(readCell(String(active)), [{ active }]);
        const digit = active ? "1" : "0";
        if (shortBooleans) assert.deepEqual(readCell(digit), [{ active }]);
        else assert.throws(() => readCell(digit), SyntaxError);
      }
    }
  }
});

it("identifies the write profile suite", () => {
  assert.deepEqual(read("manifest.json"), { profile: "write" });
});

for (const { name, columns, text, records } of read("cases.json") as Case[]) {
  it(`reads write profile rows with ${name}`, () => {
    const decoded = readRows(text, columns);
    assert.deepEqual(decoded, records);
    assert.equal(JSON.stringify(decoded), JSON.stringify(records));
  });
}

for (const { name, columns, text, invalidColumns } of read("rejections.json") as Rejection[]) {
  it(`rejects write profile input with ${name}`, () => {
    assert.throws(() => readRows(text, columns), SyntaxError);
    if (invalidColumns) assert.throws(() => writePrompt(columns), SyntaxError);
  });
}

it("writes a prompt with types in column order and a tab-separated header", () => {
  const prompt = writePrompt([
    { path: "id", type: "string" },
    { path: "address.zone", type: "number" },
    { path: "active", type: "boolean" },
  ]);
  assert.match(prompt, /id \(text\), address\.zone \(number\), active \(true or false\)/);
  assert.match(prompt, /without repeating the header/);
  assert.match(prompt, /END_ROWS on its own line/);
  assert.match(prompt, /keep trailing tabs/);
  assert.match(prompt, /"" for empty text/);
  assert.match(prompt, /as a JSON string/);
  assert.doesNotMatch(prompt, /JSON\.stringify/);
  assert.equal(prompt.split("\n").at(-1), "id\taddress.zone\tactive");
});

it("asks for quotes around reserved lines in a one-column text answer", () => {
  assert.match(writePrompt([{ path: "label", type: "string" }]), /Quote a one-column text value/);
});

it("identifies the row and path for an invalid typed cell", () => {
  assert.throws(() => readRows("pear\t2\nplum\tbad\nEND_ROWS", [
    { path: "label", type: "string" }, { path: "address.zone", type: "number" },
  ]), /Row 2.*address\.zone.*number/);
});
