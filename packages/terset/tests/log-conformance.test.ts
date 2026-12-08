// Checks the language-neutral Terset Log suite in conformance/log/.
// The package has no Log runtime yet. Every case and every rejection runs
// through the reference oracle in helpers/log-oracle.ts, which is written
// from SPEC.md alone. Row meaning is also cross-checked with the write
// profile reader.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { readRows } from "../src/index.ts";
import type { JsonObject, WriteColumn } from "../src/index.ts";
import { LOG_ERRORS, LogError, appendAnswer, appendRecords, createLog, headerLine, readLog, sliceLog } from "./helpers/log-oracle.ts";
import type { LogErrorCode, LogOptions } from "./helpers/log-oracle.ts";

const suite = new URL("../../../conformance/log/", import.meta.url);
const load = (name: string): unknown => JSON.parse(readFileSync(new URL(name, suite), "utf8"));

type Slice =
  | { readonly kind: "head" | "tail"; readonly count: number }
  | { readonly kind: "range"; readonly start: number; readonly end: number };
interface Schema { readonly name: string; readonly columns: WriteColumn[]; readonly options: LogOptions; readonly log: string }
type Case =
  | (Schema & { readonly kind: "read"; readonly records: JsonObject[] })
  | (Schema & { readonly kind: "append"; readonly records: JsonObject[]; readonly expected: string })
  | (Schema & { readonly kind: "append"; readonly answer: string; readonly expected: string })
  | (Schema & { readonly kind: "slice"; readonly slice: Slice; readonly expected: string });
interface Rejection { readonly name: string; readonly kind: string; readonly error: LogErrorCode; readonly fields: Record<string, unknown> }

type Fields = Record<string, unknown>;
function fields(value: unknown, where: string): Fields {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value), `${where} must be an object`);
  return value as Fields;
}
function text(value: unknown, where: string): string {
  assert.equal(typeof value, "string", `${where} must be a string`);
  return value as string;
}
function count(value: unknown, where: string): number {
  assert.ok(typeof value === "number" && Number.isSafeInteger(value) && value >= 0, `${where} must be a nonnegative integer`);
  return value;
}
function exactKeys(object: Fields, allowed: readonly string[], where: string): void {
  for (const key of Object.keys(object)) assert.ok(allowed.includes(key), `${where} has unexpected field ${key}`);
}

function readColumns(value: unknown, where: string): WriteColumn[] {
  assert.ok(Array.isArray(value) && value.length > 0, `${where}.columns must be a nonempty array`);
  return value.map((item: unknown, index) => {
    const column = fields(item, `${where}.columns[${index}]`);
    exactKeys(column, ["path", "type", "default", "prefix", "suffix", "nullable"], `${where}.columns[${index}]`);
    const type = text(column.type, `${where} column type`);
    assert.ok(type === "string" || type === "number" || type === "boolean", `${where} column type ${type}`);
    if (column.default !== undefined) assert.equal(typeof column.default, type, `${where} default type`);
    if (column.prefix !== undefined) text(column.prefix, `${where} prefix`);
    if (column.suffix !== undefined) text(column.suffix, `${where} suffix`);
    if (column.nullable !== undefined) assert.equal(column.nullable, true, `${where} nullable is written only as true`);
    return column as unknown as WriteColumn;
  });
}
function readOptions(value: unknown, where: string): LogOptions {
  const options = fields(value, `${where}.options`);
  exactKeys(options, ["trimTrailingTabs", "shortBooleans"], `${where}.options`);
  assert.equal(typeof options.trimTrailingTabs, "boolean", `${where}.options.trimTrailingTabs`);
  assert.equal(typeof options.shortBooleans, "boolean", `${where}.options.shortBooleans`);
  return options as unknown as LogOptions;
}
function readRecords(value: unknown, where: string): JsonObject[] {
  assert.ok(Array.isArray(value), `${where}.records must be an array`);
  return value.map((item: unknown, index) => fields(item, `${where}.records[${index}]`) as JsonObject);
}
function readSlice(value: unknown, where: string): Slice {
  const slice = fields(value, `${where}.slice`);
  if (slice.kind === "range") {
    exactKeys(slice, ["kind", "start", "end"], `${where}.slice`);
    return { kind: "range", start: count(slice.start, `${where}.slice.start`), end: count(slice.end, `${where}.slice.end`) };
  }
  assert.ok(slice.kind === "head" || slice.kind === "tail", `${where}.slice.kind`);
  exactKeys(slice, ["kind", "count"], `${where}.slice`);
  return { kind: slice.kind, count: count(slice.count, `${where}.slice.count`) };
}

function readCase(value: unknown, index: number): Case {
  const item = fields(value, `cases[${index}]`);
  const name = text(item.name, `cases[${index}].name`);
  const where = `case ${JSON.stringify(name)}`;
  const base = { name, columns: readColumns(item.columns, where), options: readOptions(item.options, where), log: text(item.log, `${where}.log`) };
  const common = ["kind", "name", "columns", "options", "log"];
  switch (item.kind) {
    case "read":
      exactKeys(item, [...common, "records"], where);
      return { ...base, kind: "read", records: readRecords(item.records, where) };
    case "append": {
      const expected = text(item.expected, `${where}.expected`);
      assert.ok((item.records === undefined) !== (item.answer === undefined), `${where} needs records or answer, not both`);
      if (item.answer !== undefined) {
        exactKeys(item, [...common, "answer", "expected"], where);
        return { ...base, kind: "append", answer: text(item.answer, `${where}.answer`), expected };
      }
      exactKeys(item, [...common, "records", "expected"], where);
      return { ...base, kind: "append", records: readRecords(item.records, where), expected };
    }
    case "slice":
      exactKeys(item, [...common, "slice", "expected"], where);
      return { ...base, kind: "slice", slice: readSlice(item.slice, where), expected: text(item.expected, `${where}.expected`) };
    default:
      assert.fail(`${where} has unknown kind ${String(item.kind)}`);
  }
}

const REJECTION_FIELDS: Record<string, readonly string[]> = {
  read: ["log"],
  append: ["log", "records", "answer"],
  slice: ["log", "slice"],
  create: ["columns", "options"],
};
function readRejection(value: unknown, index: number): Rejection {
  const item = fields(value, `rejections[${index}]`);
  const name = text(item.name, `rejections[${index}].name`);
  const kind = text(item.kind, `rejection ${name}.kind`);
  const error = text(item.error, `rejection ${name}.error`);
  const allowed = REJECTION_FIELDS[kind];
  assert.ok(allowed, `rejection ${name} has unknown kind ${kind}`);
  assert.ok((LOG_ERRORS as readonly string[]).includes(error), `rejection ${name} has unknown error ${error}`);
  exactKeys(item, ["name", "kind", "error", ...allowed], `rejection ${name}`);
  if (kind !== "create") text(item.log, `rejection ${name}.log`);
  if (kind === "append") assert.ok((item.records === undefined) !== (item.answer === undefined), `rejection ${name} needs records or answer`);
  return { name, kind, error: error as LogErrorCode, fields: item };
}

// Runs the entry point named by a rejection's kind.
function attempt({ kind, fields: item, name }: Rejection): void {
  if (kind === "create") {
    createLog(item.columns, item.options);
    return;
  }
  const log = text(item.log, name);
  if (kind === "read") readLog(log);
  else if (kind === "slice") sliceLog(log, item.slice);
  else if (item.answer !== undefined) appendAnswer(log, text(item.answer, name));
  else {
    assert.ok(Array.isArray(item.records), `rejection ${name}.records must be an array`);
    appendRecords(log, item.records);
  }
}

const sameRecords = (actual: readonly JsonObject[], expected: readonly JsonObject[], where: string): void => {
  assert.deepEqual(actual, expected, where);
  assert.equal(JSON.stringify(actual), JSON.stringify(expected), `${where}: key order`);
};
const answerOf = (rows: readonly string[]): string => [...rows, "END_ROWS"].join("\n");

const manifest = load("manifest.json");
const cases = (load("cases.json") as unknown[]).map(readCase);
const rejections = (load("rejections.json") as unknown[]).map(readRejection);

it("identifies the log suite", () => {
  assert.deepEqual(manifest, { profile: "log", logVersion: "1" });
});

it("gives every case and rejection a unique name", () => {
  for (const list of [cases, rejections]) {
    const names = list.map(({ name }) => name);
    assert.deepEqual(names.filter((name, index) => names.indexOf(name) !== index), []);
  }
});

for (const item of cases) {
  it(`keeps the ${item.kind} case ${item.name}`, () => {
    const where = `case ${item.name}`;
    const log = readLog(item.log);
    assert.equal(createLog(item.columns, item.options), `${log.header}\n`, `${where}: create gives the header`);
    assert.equal(log.header, headerLine(item.columns, item.options), `${where}: canonical header`);
    sameRecords(log.records, readRows(answerOf(log.rows), item.columns, item.options), `${where}: write profile meaning`);
    if (item.kind === "read") {
      sameRecords(log.records, item.records, where);
      return;
    }
    if (item.kind === "slice") {
      assert.equal(sliceLog(item.log, item.slice), item.expected, `${where}: slice`);
      return;
    }
    assert.ok(item.expected.startsWith(item.log), `${where}: append keeps the stored log as a byte prefix`);
    const actual = "answer" in item ? appendAnswer(item.log, item.answer) : appendRecords(item.log, item.records);
    assert.equal(actual, item.expected, `${where}: appended rows`);
    readLog(actual);
  });
}

for (const item of rejections) {
  it(`rejects the ${item.kind} case ${item.name} with ${item.error}`, () => {
    assert.throws(() => {
      attempt(item);
    }, (error: unknown) => {
      assert.ok(error instanceof LogError, `rejection ${item.name} threw ${String(error)}`);
      assert.equal(error.code, item.error, `rejection ${item.name}: ${error.message}`);
      return true;
    });
  });
}

it("keeps negative zero in the raw rejection fixtures", () => {
  const find = (name: string): Fields => {
    const match = rejections.find((item) => item.name === name);
    assert.ok(match, `missing rejection ${name}`);
    return match.fields;
  };
  const created = find("create with a negative zero default").columns as Fields[];
  assert.ok(Object.is(created[0]?.default, -0), "the create default must parse as -0");
  const appended = find("appending negative zero under a zero default").records as Fields[];
  assert.ok(Object.is(appended[0]?.n, -0), "the appended value must parse as -0");
});

it("covers every log rule with valid cases", () => {
  const reads = cases.filter((item) => item.kind === "read");
  const has = (test: (item: Case) => boolean, what: string, list: readonly Case[] = reads): void => {
    assert.ok(list.some(test), `no case covers ${what}`);
  };
  const columns = (item: Case): WriteColumn[] => item.columns;
  has((item) => item.log.split("\n").length === 2, "an empty log");
  has((item) => columns(item).length === 1, "one column");
  has((item) => columns(item).some(({ path }) => path.includes(".")), "nested paths");
  has((item) => columns(item).some(({ nullable }) => nullable === true), "nullable columns");
  has((item) => columns(item).some(({ prefix }) => prefix !== undefined), "prefixes");
  has((item) => columns(item).some(({ suffix }) => suffix !== undefined), "suffixes");
  for (const type of ["string", "number", "boolean"]) {
    has((item) => columns(item).some((column) => column.type === type && column.default !== undefined), `${type} defaults`);
  }
  has((item) => item.options.trimTrailingTabs && !item.options.shortBooleans, "trimmed rows");
  has((item) => item.options.shortBooleans && !item.options.trimTrailingTabs, "1 and 0 booleans");
  has((item) => item.options.trimTrailingTabs && item.options.shortBooleans, "both flags");
  has((item) => item.options.trimTrailingTabs && columns(item).some((column) => column.default !== undefined), "trimming with defaults");
  has((item) => columns(item).some(({ path }) => path.startsWith("__proto__")) && columns(item).some(({ path }) => path.startsWith("constructor")), "own __proto__ and constructor fields");
  has((item) => item.log.includes("\\u0000"), "U+0000 in a JSON string cell");
  has((item) => item.log.includes("\nInfinity\n"), "literal Infinity text");
  has((item) => item.log.includes("\t\"") || item.log.includes("\n\""), "JSON string cells");
  has((item) => /\n"(?:END_ROWS|---|```[A-Za-z0-9_-]*)"\n/.test(item.log), "quoted reserved row lines");
  has((item) => item.log.split("\n")[0]?.includes('"') === true, "JSON values in the header");
  const appends = cases.filter((item) => item.kind === "append");
  has((item) => "answer" in item, "appending a model answer", appends);
  has((item) => "records" in item && item.records.length === 0, "appending nothing", appends);
  has((item) => "records" in item && item.records.length > 1, "appending several records", appends);
  has((item) => item.log.split("\n").length === 2, "appending to an empty log", appends);
  const affixDefault = (item: Case): boolean => columns(item).some((column) => column.prefix !== undefined && column.default !== undefined);
  has((item) => affixDefault(item) && "records" in item, "appending a default that lacks the affixes", appends);
  has((item) => affixDefault(item) && "answer" in item, "a blank answer cell under an affixed default", appends);
  const slices = cases.flatMap((item) => (item.kind === "slice" ? [item.slice] : []));
  for (const kind of ["head", "tail", "range"]) assert.ok(slices.some((slice) => slice.kind === kind), `no ${kind} slice`);
  const operands = slices.flatMap((slice) => (slice.kind === "range" ? [slice.start, slice.end] : [slice.count]));
  assert.ok(operands.includes(Number.MAX_SAFE_INTEGER), "no slice at the safe integer limit");
  assert.ok(reads.length >= 15 && appends.length >= 8 && slices.length >= 9, "too few valid cases");
});

it("covers every error code and entry point with rejections", () => {
  for (const error of LOG_ERRORS) assert.ok(rejections.some((item) => item.error === error), `no rejection uses ${error}`);
  for (const kind of Object.keys(REJECTION_FIELDS)) assert.ok(rejections.some((item) => item.kind === kind), `no ${kind} rejection`);
  assert.ok(rejections.length >= 50, "too few rejections");
});
