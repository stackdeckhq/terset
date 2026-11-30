import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { readRows } from "../src/index.ts";
import type { JsonObject, WriteColumn } from "../src/index.ts";

interface Answer { name: string; columns: WriteColumn[]; text: string; records: JsonObject[] }
const fixture = new URL("write-profile-benchmark.json", import.meta.url);
const script = fileURLToPath(new URL("../../terset-py/tests/write_profile_parity.py", import.meta.url));

it("reads recorded rows-arm answers to the same records in JavaScript and Python", () => {
  const input = readFileSync(fixture, "utf8");
  const answers = JSON.parse(input) as Answer[];
  const javascript = answers.map(({ name, columns, text, records }) => {
    const decoded = readRows(text, columns);
    assert.deepEqual(decoded, records, name);
    assert.equal(JSON.stringify(decoded), JSON.stringify(records), name);
    return decoded;
  });
  const python = spawnSync("python3", ["-B", script], { input, encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const decoded: unknown = JSON.parse(python.stdout);
  assert.deepEqual(decoded, javascript);
  assert.equal(JSON.stringify(decoded), JSON.stringify(javascript));
});
