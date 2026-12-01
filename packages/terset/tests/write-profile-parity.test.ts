import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { readRows } from "../src/index.ts";
import type { JsonObject, WriteColumn } from "../src/index.ts";

interface Answer { name: string; columns: WriteColumn[]; text: string; records: JsonObject[] }
interface PythonJson { stdlib: string; canonical: string }

const fixture = new URL("write-profile-benchmark.json", import.meta.url);
const conformance = new URL("../../../conformance/write-profile/cases.json", import.meta.url);
const script = fileURLToPath(new URL("../../terset-py/tests/write_profile_parity.py", import.meta.url));

// Python's json.dumps writes a few values with a different spelling from JSON.stringify.
// The values still match, and the package writer spells them the same.
// Every other answer must match as text.
const STDLIB_SPELLING = new Map([
  ["canonical finite binary64 numbers", "floats such as 1e-07 for 1e-7, or 1e+20 for 100000000000000000000"],
  ["escaped Unicode code units", "a lone surrogate written raw, where JSON.stringify writes \\ud800"],
]);

function readAnswers(url: URL): Answer[] {
  return JSON.parse(readFileSync(url, "utf8")) as Answer[];
}

it("reads recorded answers and shared cases to the same JSON text in JavaScript and Python", () => {
  const answers = [...readAnswers(fixture), ...readAnswers(conformance)];
  const javascript = answers.map(({ name, columns, text, records }) => {
    const decoded = readRows(text, columns);
    assert.deepEqual(decoded, records, name);
    return JSON.stringify(decoded);
  });
  const python = spawnSync("python3", ["-B", script], { input: JSON.stringify(answers), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const output = JSON.parse(python.stdout) as PythonJson[];
  assert.equal(output.length, answers.length);
  answers.forEach(({ name }, i) => {
    const expected = javascript[i];
    const actual = output[i];
    assert.ok(expected !== undefined && actual !== undefined, name);
    assert.equal(actual.canonical, expected, name);
    if (STDLIB_SPELLING.has(name)) {
      assert.notEqual(actual.stdlib, expected, `${name} no longer needs its exception`);
      assert.deepEqual(JSON.parse(actual.stdlib), JSON.parse(expected), name);
    } else {
      assert.equal(actual.stdlib, expected, name);
    }
  });
});
