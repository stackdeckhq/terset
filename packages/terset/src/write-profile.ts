import { setPath, simpleSegment } from "./entry-syntax.ts";
import type { JsonObject } from "./terset.ts";

const END_LINE = "END_ROWS";
const FENCE = /^```[A-Za-z0-9_-]*$/;
const NUMBER = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
// A zero value needs an unsigned all-zero spelling. This rejects negative zero and underflow.
const ZERO = /^0(?:\.0+)?(?:[eE][+-]?[0-9]+)?$/;
const TYPE_WORDS = { string: "text", number: "number", boolean: "true or false" } as const;

export interface WriteColumn {
  readonly path: string;
  readonly type: keyof typeof TYPE_WORDS;
}

interface Column extends WriteColumn { segments: string[] }

function readColumns(columns: unknown): Column[] {
  if (!Array.isArray(columns) || columns.length === 0) throw new SyntaxError("Expected at least one write-profile column.");
  const paths = new Set<string>();
  const parents = new Set<string>();
  return Array.from(columns, (column: unknown) => {
    if (typeof column !== "object" || column === null || !("path" in column)
      || typeof column.path !== "string" || !("type" in column)) {
      throw new SyntaxError("Expected a column with a path and type.");
    }
    const { path, type } = column;
    if (type !== "string" && type !== "number" && type !== "boolean") {
      throw new SyntaxError(`Invalid type for column ${JSON.stringify(path)}.`);
    }
    const segments = path.split(".");
    const [root, child] = segments;
    if (root === undefined || segments.length > 2 || !segments.every(simpleSegment)) {
      throw new SyntaxError(`Invalid column path ${JSON.stringify(path)}.`);
    }
    if (paths.has(path)) throw new SyntaxError(`Duplicate column path ${path}.`);
    if (child === undefined ? parents.has(root) : paths.has(root)) {
      throw new SyntaxError(`Column ${root} cannot be both a field and an object.`);
    }
    paths.add(path);
    if (child !== undefined) parents.add(root);
    return { path, type, segments };
  });
}

/** Build the model's instructions and header for the supplied columns. */
export function writePrompt(columns: readonly WriteColumn[]): string {
  const schema = readColumns(columns);
  const fields = schema.map(({ path, type }) => `${path} (${TYPE_WORDS[type]})`).join(", ");
  const reserved = schema.length === 1 && schema[0]?.type === "string"
    ? " Quote a one-column text value if it is END_ROWS or a fence line like ``` or ```tsv." : "";
  return `Write the records in the order given. The fields in order are ${fields}. A dotted name is a field inside an object.\n\n`
    + `Write one tab-separated row per record using the columns below, without repeating the header, then write ${END_LINE} on its own line. `
    + 'Leave absent cells blank, keep trailing tabs, and write "" for empty text. '
    + "Write text that contains a tab, a line break or a double quote as a JSON string."
    + reserved + " Return only the answer.\n" + schema.map(({ path }) => path).join("\t");
}

function readCell(cell: string, { path, type }: Column, row: number): string | number | boolean {
  const location = `Row ${row} column ${path}`;
  if (type === "string") {
    if (!cell.startsWith('"')) return cell;
    try {
      const value: unknown = JSON.parse(cell);
      if (typeof value === "string") return value;
    } catch {
      // Add the row and column to the parse error.
    }
    throw new SyntaxError(`${location} must be a valid JSON string when it starts with a double quote.`);
  }
  if (type === "boolean") {
    if (cell === "true" || cell === "false") return cell === "true";
    throw new SyntaxError(`${location} must be true or false.`);
  }
  const value = Number(cell);
  if (NUMBER.test(cell) && Number.isFinite(value) && (value !== 0 || ZERO.test(cell))) return value;
  throw new SyntaxError(`${location} must be a finite JSON number.`);
}

function trimEmptyLines(lines: string[]): void {
  while (lines.at(-1) === "") lines.pop();
}

/** Read the rows of a write-profile answer with the supplied columns. */
export function readRows(text: string, columns: readonly WriteColumn[]): JsonObject[] {
  const schema = readColumns(columns);
  if (typeof text !== "string") throw new SyntaxError("Expected write-profile answer text.");
  if (/\r(?!\n)/.test(text)) throw new SyntaxError("Expected LF or CRLF line endings.");
  let lines = text.split(/\r?\n/);
  trimEmptyLines(lines);
  if (FENCE.test(lines[0] ?? "")) {
    const closing = lines.indexOf("```", 1);
    if (closing < 0) throw new SyntaxError("Missing closing code fence.");
    if (closing !== lines.length - 1) throw new SyntaxError("Unexpected content after the closing code fence.");
    lines = lines.slice(1, closing);
    trimEmptyLines(lines);
  }
  const end = lines.indexOf(END_LINE);
  if (end < 0) throw new SyntaxError(`Missing ${END_LINE} end line.`);
  if (end !== lines.length - 1) throw new SyntaxError(`Unexpected content after ${END_LINE}.`);
  lines.pop();

  return lines.map((line, index) => {
    const row = index + 1;
    if (FENCE.test(line)) throw new SyntaxError(`Unexpected code fence on row ${row}.`);
    const cells = line.split("\t");
    if (cells.length !== schema.length) {
      throw new SyntaxError(`Row ${row} has ${cells.length} cells, expected ${schema.length}.`);
    }
    const record: JsonObject = {};
    for (const [columnIndex, column] of schema.entries()) {
      const cell = cells[columnIndex];
      if (cell) setPath(record, column.segments, readCell(cell, column, row));
    }
    return record;
  });
}
