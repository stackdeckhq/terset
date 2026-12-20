import { setPath, simpleSegment } from "./entry-syntax.ts";
import type { JsonObject, JsonValue } from "./terset.ts";

const END_LINE = "END_ROWS";
const COMPACT_END_LINE = "---";
const FENCE = /^```[A-Za-z0-9_-]*$/;
const NUMBER = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
// A zero value needs an unsigned all-zero spelling. This rejects negative zero and underflow.
const ZERO = /^0(?:\.0+)?(?:[eE][+-]?[0-9]+)?$/;
const TYPE_WORDS = { string: "text", number: "number", boolean: "true or false" } as const;
const COMPACT_TYPE_WORDS = { string: "str", number: "num", boolean: "1/0" } as const;

export interface WriteColumn {
  readonly path: string;
  readonly type: keyof typeof TYPE_WORDS;
  /** Default value applied when the cell is left blank. */
  readonly default?: string | number | boolean;
  /** Constant prefix prepended to decoded string cells. */
  readonly prefix?: string;
  /** Constant suffix appended to decoded string cells. */
  readonly suffix?: string;
  /** Allow literal `null` values in this column. */
  readonly nullable?: boolean;
}

export interface WriteOptions {
  /** Compact mode: trims trailing tabs, uses 1/0 booleans, shorter prompt, and `---` end marker. */
  readonly compact?: boolean;
  /** Allow omitting trailing empty tabs on each row. */
  readonly trimTrailingTabs?: boolean;
  /** Accept 1/0 in addition to true/false for boolean columns. */
  readonly shortBooleans?: boolean;
  /** Custom end-of-rows marker line (defaults to "END_ROWS", or "---" in compact mode). */
  readonly endLine?: string;
}

interface ResolvedOptions {
  compact: boolean;
  trimTrailingTabs: boolean;
  shortBooleans: boolean;
  endLine: string;
}

interface Column extends WriteColumn { segments: string[] }

function resolveOptions(options?: WriteOptions): ResolvedOptions {
  if (options === undefined) {
    return { compact: false, trimTrailingTabs: false, shortBooleans: false, endLine: END_LINE };
  }
  const compact = options.compact === true;
  const endLine = options.endLine ?? (compact ? COMPACT_END_LINE : END_LINE);
  if (typeof endLine !== "string" || !endLine || /[\t\r\n]/.test(endLine) || endLine.trim() !== endLine) {
    throw new SyntaxError("Invalid write-profile endLine.");
  }
  return {
    compact,
    trimTrailingTabs: options.trimTrailingTabs ?? compact,
    shortBooleans: options.shortBooleans ?? compact,
    endLine,
  };
}

function readColumns(columns: unknown): Column[] {
  if (!Array.isArray(columns) || columns.length === 0) throw new SyntaxError("Expected at least one write-profile column.");
  const paths = new Set<string>();
  const parents = new Set<string>();
  return Array.from(columns, (column: unknown) => {
    if (typeof column !== "object" || column === null || !("path" in column)
      || typeof column.path !== "string" || !("type" in column)) {
      throw new SyntaxError("Expected a column with a path and type.");
    }
    const col = column as WriteColumn;
    const { path, type } = col;
    if ((type as string) !== "string" && (type as string) !== "number" && (type as string) !== "boolean") {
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
    if (col.default !== undefined) {
      if (type === "string" && typeof col.default !== "string") throw new SyntaxError(`Invalid default for column ${path}.`);
      if (type === "boolean" && typeof col.default !== "boolean") throw new SyntaxError(`Invalid default for column ${path}.`);
      if (type === "number" && (typeof col.default !== "number" || !Number.isFinite(col.default) || Object.is(col.default, -0))) {
        throw new SyntaxError(`Invalid default for column ${path}.`);
      }
    }
    if ((col.prefix !== undefined || col.suffix !== undefined) && type !== "string") {
      throw new SyntaxError(`Prefix/suffix only allowed on string column ${path}.`);
    }
    paths.add(path);
    if (child !== undefined) parents.add(root);
    return {
      path,
      type,
      segments,
      ...(col.default !== undefined ? { default: col.default } : {}),
      ...(col.prefix !== undefined ? { prefix: col.prefix } : {}),
      ...(col.suffix !== undefined ? { suffix: col.suffix } : {}),
      ...(col.nullable === true ? { nullable: true } : {}),
    };
  });
}

function formatColumnSpec(column: Column, opts: ResolvedOptions): string {
  const short = column.type === "boolean" ? opts.shortBooleans : opts.compact;
  const typeWord = short ? COMPACT_TYPE_WORDS[column.type] : TYPE_WORDS[column.type];
  const extras: string[] = [];
  if (column.prefix !== undefined || column.suffix !== undefined) {
    extras.push(`omit ${column.prefix ?? ""}*${column.suffix ?? ""}`);
  }
  if (column.default !== undefined) {
    extras.push(`blank=${String(column.default)}`);
  }
  if (column.nullable) extras.push("nullable");
  return extras.length ? `${column.path} (${typeWord}; ${extras.join(", ")})` : `${column.path} (${typeWord})`;
}

/** Build the model's instructions and header for the supplied columns. */
export function writePrompt(columns: readonly WriteColumn[], options?: WriteOptions): string {
  const schema = readColumns(columns);
  const opts = resolveOptions(options);
  const hasExtras = schema.some(c => c.default !== undefined || c.prefix !== undefined || c.suffix !== undefined || c.nullable);
  const header = schema.map(({ path }) => path).join("\t");

  const fields = schema.map(c => formatColumnSpec(c, opts)).join(", ");
  if (opts.compact) {
    const reserved = schema.length === 1 && schema[0]?.type === "string"
      ? ` Quote "${opts.endLine}" or fence lines.` : "";
    const trailing = opts.trimTrailingTabs ? "Omit trailing tabs." : "Keep trailing tabs.";
    return `Output TSV rows (no header), then ${opts.endLine}. Fields: ${fields}. `
      + `Blank=absent (or default), ""=empty text, JSON-quote tabs/newlines/quotes. ${trailing}${reserved}\n${header}`;
  }

  const reserved = schema.length === 1 && schema[0]?.type === "string"
    ? ` Quote a one-column text value if it is ${opts.endLine} or a fence line like \`\`\` or \`\`\`tsv.` : "";
  const trailing = opts.trimTrailingTabs ? "omit trailing tabs" : "keep trailing tabs";
  const blankNote = hasExtras ? "Leave absent or default cells blank" : "Leave absent cells blank";
  return `Write the records in the order given. The fields in order are ${fields}. A dotted name is a field inside an object.\n\n`
    + `Write one tab-separated row per record using the columns below, without repeating the header, then write ${opts.endLine} on its own line. `
    + `${blankNote}, ${trailing}, and write "" for empty text. `
    + "Write text that contains a tab, a line break or a double quote as a JSON string."
    + reserved + " Return only the answer.\n" + header;
}

function readCell(cell: string, column: Column, row: number, opts: ResolvedOptions): JsonValue {
  const { path, type, prefix, suffix, nullable } = column;
  const location = `Row ${row} column ${path}`;
  if (nullable && cell === "null") return null;
  if (type === "string") {
    let text: string;
    if (!cell.startsWith('"')) {
      text = cell;
    } else {
      let parsed: unknown;
      let ok = false;
      try {
        parsed = JSON.parse(cell);
        ok = typeof parsed === "string";
      } catch {
        // Add the row and column to the parse error.
      }
      if (!ok) {
        throw new SyntaxError(`${location} must be a valid JSON string when it starts with a double quote.`);
      }
      text = parsed as string;
    }
    return (prefix ?? "") + text + (suffix ?? "");
  }
  if (type === "boolean") {
    if (cell === "true" || cell === "false") return cell === "true";
    if (opts.shortBooleans && (cell === "1" || cell === "0")) return cell === "1";
    throw new SyntaxError(opts.shortBooleans ? `${location} must be 1, 0, true or false.` : `${location} must be true or false.`);
  }
  const value = Number(cell);
  if (NUMBER.test(cell) && Number.isFinite(value) && (value !== 0 || ZERO.test(cell))) return value;
  throw new SyntaxError(`${location} must be a finite JSON number.`);
}

function trimEmptyLines(lines: string[]): void {
  while (lines.at(-1) === "") lines.pop();
}

function parseRowLine(line: string, row: number, schema: readonly Column[], opts: ResolvedOptions): JsonObject {
  if (FENCE.test(line)) throw new SyntaxError(`Unexpected code fence on row ${row}.`);
  const cells = line === "" && opts.trimTrailingTabs ? [] : line.split("\t");
  if (opts.trimTrailingTabs) {
    if (cells.length > schema.length) {
      throw new SyntaxError(`Row ${row} has ${cells.length} cells, expected at most ${schema.length}.`);
    }
  } else if (cells.length !== schema.length) {
    throw new SyntaxError(`Row ${row} has ${cells.length} cells, expected ${schema.length}.`);
  }
  const record: JsonObject = {};
  for (const [columnIndex, column] of schema.entries()) {
    const cell = cells[columnIndex] ?? "";
    if (cell) {
      setPath(record, column.segments, readCell(cell, column, row, opts));
    } else if (column.default !== undefined) {
      setPath(record, column.segments, column.default);
    }
  }
  return record;
}

/** Read the rows of a write-profile answer with the supplied columns. */
export function readRows(text: string, columns: readonly WriteColumn[], options?: WriteOptions): JsonObject[] {
  const schema = readColumns(columns);
  const opts = resolveOptions(options);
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
  const end = lines.indexOf(opts.endLine);
  if (end < 0) throw new SyntaxError(`Missing ${opts.endLine} end line.`);
  if (end !== lines.length - 1) throw new SyntaxError(`Unexpected content after ${opts.endLine}.`);
  lines.pop();

  return lines.map((line, index) => parseRowLine(line, index + 1, schema, opts));
}

/**
 * Incrementally parse write-profile rows from a streamed LLM response.
 * Yields each typed record as soon as its line completes, validating fences
 * and the end marker identically to `readRows`.
 */
export async function* readRowsStream(
  chunks: AsyncIterable<string> | Iterable<string>,
  columns: readonly WriteColumn[],
  options?: WriteOptions,
): AsyncGenerator<JsonObject, void, void> {
  const schema = readColumns(columns);
  const opts = resolveOptions(options);
  let buffer = "";
  const state = { firstLine: true, fenced: false, sawEnd: false, sawCloseFence: false, rowIndex: 0 };

  function handleLine(rawLine: string): JsonObject | undefined {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (line.includes("\r")) throw new SyntaxError("Expected LF or CRLF line endings.");
    if (state.firstLine) {
      state.firstLine = false;
      if (FENCE.test(line)) {
        state.fenced = true;
        return undefined;
      }
    }
    if (state.sawCloseFence) {
      if (line !== "") throw new SyntaxError("Unexpected content after the closing code fence.");
      return undefined;
    }
    if (state.sawEnd) {
      if (state.fenced && line === "```") {
        state.sawCloseFence = true;
        return undefined;
      }
      if (line !== "") throw new SyntaxError(`Unexpected content after ${opts.endLine}.`);
      return undefined;
    }
    if (line === opts.endLine) {
      state.sawEnd = true;
      return undefined;
    }
    state.rowIndex++;
    return parseRowLine(line, state.rowIndex, schema, opts);
  }

  for await (const chunk of chunks) {
    if (typeof chunk !== "string") throw new SyntaxError("Expected write-profile answer text.");
    buffer += chunk;
    let nl = buffer.indexOf("\n");
    while (nl >= 0) {
      const record = handleLine(buffer.slice(0, nl));
      buffer = buffer.slice(nl + 1);
      if (record !== undefined) yield record;
      nl = buffer.indexOf("\n");
    }
  }
  if (buffer.length > 0) {
    if (buffer.includes("\r")) throw new SyntaxError("Expected LF or CRLF line endings.");
    const record = handleLine(buffer);
    if (record !== undefined) yield record;
  }
  if (state.fenced && !state.sawCloseFence) throw new SyntaxError("Missing closing code fence.");
  if (!state.sawEnd) throw new SyntaxError(`Missing ${opts.endLine} end line.`);
}
