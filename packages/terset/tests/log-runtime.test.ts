import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import {
  appendLog, createLog, encodeRowsAsyncStream, encodeRowsStream, formatLogRow, LogError, logRulesFor, readLog, rulesFor, sliceLog,
} from "../src/index.ts";
import type { LogColumn, LogOptions, LogSlice } from "../src/index.ts";

function load(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../../conformance/log/${name}.json`, import.meta.url), "utf8"));
}

function fixtures(name: string, count: number): Record<string, unknown>[] {
  const list = load(name);
  assert.ok(Array.isArray(list));
  assert.equal(list.length, count);
  return list.map((item: unknown) => {
    assert.ok(typeof item === "object" && item !== null && !Array.isArray(item));
    return item as Record<string, unknown>;
  });
}

it("uses Log version 1 fixtures", () => {
  assert.deepEqual(load("manifest"), { profile: "log", logVersion: "1" });
});

for (const item of fixtures("cases", 54)) {
  const { kind, name, log, expected, answer, records } = item;
  assert.equal(typeof name, "string");
  assert.ok(typeof log === "string");
  it(`matches the Log fixture: ${String(name)}`, () => {
    const columns = item.columns as LogColumn[];
    const options = item.options as LogOptions;
    const parsed = readLog(log);
    const header = createLog(columns, options);
    assert.equal(header, `${parsed.header}\n`);
    assert.equal([...encodeRowsStream(columns, parsed.records, options)].join(""), log);
    if (kind === "read") {
      assert.deepEqual(parsed.records, records);
      assert.equal(JSON.stringify(parsed.records), JSON.stringify(records));
    } else if (kind === "append") {
      const input = answer ?? records;
      assert.ok(typeof input === "string" || Array.isArray(input));
      const actual = appendLog(log, input);
      assert.equal(actual, expected);
      assert.ok(actual.startsWith(log));
      readLog(actual);
    } else {
      assert.equal(kind, "slice");
      const actual = sliceLog(log, item.slice as LogSlice);
      assert.equal(actual, expected);
      readLog(actual);
    }
  });
}

for (const item of fixtures("rejections", 136)) {
  it(`rejects the Log fixture: ${String(item.name)}`, () => {
    const { kind, log, answer, records } = item;
    assert.throws(() => {
      if (kind === "create") {
        // Rejection fixtures deliberately include values outside the public types.
        createLog(item.columns as LogColumn[], item.options as LogOptions);
        return;
      }
      assert.ok(typeof log === "string");
      if (kind === "read") readLog(log);
      else if (kind === "slice") sliceLog(log, item.slice as LogSlice);
      else {
        assert.equal(kind, "append");
        const input = answer ?? records;
        assert.ok(typeof input === "string" || Array.isArray(input));
        appendLog(log, input);
      }
    }, (error: unknown) => error instanceof LogError && error.code === item.error);
  });
}

const firstRule = "The first line is the header; each later line is one record whose tab-separated cells follow the header columns in order. The last header cell, @log with any flags after a colon, is a marker, not a column. Header cells are path:type.";

it("fits the exact Log rules using only the header", () => {
  const header = 'a.b:string?~id-*=none\tready:boolean\t@log:trim,bool01';
  const expected = [
    firstRule,
    "An empty cell means absent, unless its column has a default.",
    "A text cell that starts with a double quote is a JSON string.",
    "Header a.b is field b in object a.",
    "path:type? accepts null.",
    "path:string~p*s adds p before and s after each text cell, except a blank cell that takes a default.",
    "path:type=v means a blank cell is v.",
    "With trim in the marker flags, rows omit trailing empty cells, and a missing cell reads as a blank one.",
    "With bool01 in the marker flags, boolean cells are 1 for true and 0 for false.",
  ].join(" ");
  assert.equal(logRulesFor(header), expected);
  assert.equal(rulesFor(header), expected);
  assert.equal(logRulesFor(`${header}\nthis\ris not a canonical row`), expected);
  assert.equal(rulesFor(`${header}\nthis\ris not a canonical row`), expected);
  assert.equal(logRulesFor("n:number\t@log"), `${firstRule} Empty cells mean absent.`);
  assert.equal(logRulesFor("n:number=0\t@log"), `${firstRule} path:type=v means a blank cell is v.`);
  assert.throws(() => logRulesFor("n:number\t@log:oops"), { code: "header" });
  assert.throws(() => logRulesFor("n:number\tn:string\t@log\n"), { code: "schema" });
});

const streamColumns = [{ path: "message", type: "string" }, { path: "ok", type: "boolean" }] as const;
const streamOptions = { trimTrailingTabs: true, shortBooleans: true };
const streamRows = [{ message: "END_ROWS" }, {}, { message: "a\tb", ok: true }];

it("formats one row and writes a synchronous stream lazily in a single pass", () => {
  assert.equal(formatLogRow(streamColumns, streamRows[0], streamOptions), '"END_ROWS"');
  assert.equal(formatLogRow(streamColumns, {}, streamOptions), "");
  const header = createLog(streamColumns, streamOptions);
  let opens = 0;
  let pulls = 0;
  const source = {
    *[Symbol.iterator]() {
      opens++;
      for (const row of streamRows) {
        pulls++;
        yield row;
      }
    },
  };
  const stream = encodeRowsStream(streamColumns, source, streamOptions);
  assert.deepEqual(stream.next(), { value: header, done: false });
  assert.equal(opens, 0);
  const first = stream.next();
  assert.equal(first.value, '"END_ROWS"\n');
  assert.equal(pulls, 1);
  assert.equal(header + first.value + [...stream].join(""), appendLog(header, streamRows));
  assert.equal(opens, 1);
  assert.equal(pulls, streamRows.length);
});

it("writes async cursor rows on demand and accepts synchronous rows too", async () => {
  const header = createLog(streamColumns, streamOptions);
  let pulls = 0;
  const source = {
    async *[Symbol.asyncIterator]() {
      for (const row of streamRows) {
        pulls++;
        yield await Promise.resolve(row);
      }
    },
  };
  const stream = encodeRowsAsyncStream(streamColumns, source, streamOptions);
  assert.deepEqual(await stream.next(), { value: header, done: false });
  assert.equal(pulls, 0);
  const first = await stream.next();
  assert.equal(first.value, '"END_ROWS"\n');
  assert.equal(pulls, 1);
  let text = header + first.value;
  for await (const chunk of stream) text += chunk;
  const expected = appendLog(header, streamRows);
  assert.equal(text, expected);
  assert.equal(pulls, streamRows.length);
  let fromSync = "";
  for await (const chunk of encodeRowsAsyncStream(streamColumns, streamRows, streamOptions)) fromSync += chunk;
  assert.equal(fromSync, expected);
});

it("rejects an invalid row mid-stream after yielding earlier rows", async () => {
  const cols = [{ path: "n", type: "number" as const }];
  const badRows = [{ n: 1 }, { n: "bad" as unknown as number }, { n: 2 }];
  const syncStream = encodeRowsStream(cols, badRows);
  assert.deepEqual(syncStream.next(), { value: "n:number\t@log\n", done: false });
  assert.deepEqual(syncStream.next(), { value: "1\n", done: false });
  assert.throws(() => syncStream.next(), (error: unknown) => error instanceof LogError && error.code === "record");
  assert.deepEqual(syncStream.next(), { value: undefined, done: true });

  const asyncStream = encodeRowsAsyncStream(cols, badRows);
  assert.deepEqual(await asyncStream.next(), { value: "n:number\t@log\n", done: false });
  assert.deepEqual(await asyncStream.next(), { value: "1\n", done: false });
  await assert.rejects(() => asyncStream.next(), (error: unknown) => error instanceof LogError && error.code === "record");
  assert.deepEqual(await asyncStream.next(), { value: undefined, done: true });
});
