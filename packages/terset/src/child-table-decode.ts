import { CHILD_SUFFIX, CHILD_TAG, MAX_CHILD_DEPTH, NAMED_MARKER, object, quotedEnd, readKey, simpleSegment } from "./entry-syntax.ts";
import { hasHeaderModifier } from "./compact-decode.ts";
import type { JsonRoot } from "./terset.ts";

interface ChildColumn {
  position: number;
  field: string;
  table: ChildTable;
  groups: Map<number, { start: number; end: number }>;
}
interface ChildTable {
  lines: string[];
  keyed: boolean;
  rowDepth: number;
  width: number;
  trimmed: boolean;
  children: Map<string, ChildColumn>;
}
type ReadTable = (lines: string[], start: number, count: number, keyed: boolean, rowDepth: number) => JsonRoot;

function isChildColumnHeading(heading: string): boolean {
  if (!heading.endsWith(CHILD_SUFFIX)) return false;
  const name = heading.slice(0, -CHILD_SUFFIX.length);
  if (name.startsWith('"')) return quotedEnd(name) === name.length;
  return !name.includes("=") && !name.includes("+") && !name.includes("~") && !name.includes("?.");
}

export function hasChildHeading(header: string | undefined): boolean {
  if (header === undefined || !header.includes(CHILD_SUFFIX)) return false;
  return header.split("\t").some(isChildColumnHeading);
}

function isHoistedHeading(heading: string): boolean {
  if (heading.startsWith('"')) {
    const end = quotedEnd(heading);
    if (end < 0) return false;
    const rest = heading.slice(end);
    return rest.startsWith("==") || rest.startsWith("+=");
  }
  const eq = heading.indexOf("==");
  if (eq > 0 && !heading.slice(0, eq).includes("~") && !heading.slice(0, eq).includes("=")) return true;
  const plus = heading.indexOf("+=");
  if (plus > 0 && !heading.slice(0, plus).includes("~") && !heading.slice(0, plus).includes("=")) return true;
  return false;
}

function indentOf(line: string | undefined): number {
  if (line === undefined) return -1;
  let depth = 0;
  while (line[depth] === " ") depth++;
  return depth;
}

export function readChildTable(lines: string[], start: number, count: number, keyed: boolean, rowDepth: number,
  readTable: ReadTable): { value: JsonRoot; next: number; tagged: boolean } {
  if (count > lines.length - start - 1) throw new SyntaxError("Row count mismatch.");
  let cursor = start;
  let tagged = false;

  function take(depth: number): string {
    const line = lines[cursor];
    if (line === undefined || indentOf(line) !== depth) throw new SyntaxError("Wrong child indentation or row count.");
    cursor++;
    return line.slice(depth);
  }

  function readHeader(depth: number, keyed: boolean, rowDepth: number): ChildTable {
    if (depth > MAX_CHILD_DEPTH) throw new SyntaxError("Too many child levels.");
    const headings = take(depth).split("\t");
    const named = headings.at(-1) === NAMED_MARKER;
    const posCount = headings.length - (named ? 1 : 0);
    const children = new Map<string, ChildColumn>();
    let activePos = 0;
    let hasMod = false;
    for (let position = 0; position < posCount; position++) {
      const heading = headings[position] ?? "";
      if (keyed && position === 0) {
        activePos++;
        continue;
      }
      if (isChildColumnHeading(heading)) {
        const name = heading.slice(0, -CHILD_SUFFIX.length);
        if (!name.startsWith('"') && !simpleSegment(name)) {
          throw new SyntaxError("Invalid child heading.");
        }
        if (children.has(name)) throw new SyntaxError("Duplicate or conflicting header.");
        headings[position] = name;
        const field = readKey(name);
        children.set(name, { position: activePos, field, table: readHeader(depth + 1, false, rowDepth + 2), groups: new Map() });
        activePos++;
        continue;
      }
      if (hasHeaderModifier(heading)) hasMod = true;
      if (!isHoistedHeading(heading)) activePos++;
    }
    return { lines: [headings.join("\t")], keyed, rowDepth, width: activePos, trimmed: hasMod && !named, children };
  }

  function readRow(table: ChildTable, depth: number): void {
    const raw = take(depth);
    const omitted = new Set<number>();
    let prior = -1;
    const index = table.lines.length - 1;
    while (indentOf(lines[cursor]) === depth + 1) {
      let child: ChildColumn | undefined;
      if (table.children.size > 1) {
        const tag = take(depth + 1);
        if (tag.startsWith(CHILD_TAG)) child = table.children.get(tag.slice(CHILD_TAG.length));
        if (!child || child.position <= prior) throw new SyntaxError("Invalid child group tag or order.");
        tagged = true;
      } else {
        child = table.children.values().next().value;
        if (!child) throw new SyntaxError("Unexpected child rows.");
      }
      const start = child.table.lines.length - 1;
      while (indentOf(lines[cursor]) === depth + 1 && !lines[cursor]?.startsWith(CHILD_TAG, depth + 1)) {
        readRow(child.table, depth + 1);
      }
      const end = child.table.lines.length - 1;
      if (start === end) throw new SyntaxError("Empty child group.");
      child.groups.set(index, { start, end });
      omitted.add(child.position);
      prior = child.position;
    }
    if (indentOf(lines[cursor]) > depth + 1) throw new SyntaxError("Wrong child indentation or row count.");
    if (!omitted.size) {
      table.lines.push(raw);
      return;
    }
    // Restore positions in one pass, even when a row omits many cells.
    const cells = raw === "" && (omitted.size === table.width || table.trimmed) ? [] : raw.split("\t");
    const restored: string[] = [];
    let cell = 0;
    const totalPositions = table.trimmed ? Math.max(table.width, cells.length + omitted.size) : cells.length + omitted.size;
    for (let position = 0; position < totalPositions; position++) {
      restored.push(omitted.has(position) ? "0" : (cell < cells.length ? (cells[cell++] ?? "") : ""));
    }
    if (cell !== cells.length) throw new SyntaxError("Wrong cell count.");
    if (table.trimmed) {
      while (restored.length > 0 && restored[restored.length - 1] === "") restored.pop();
    }
    table.lines.push(restored.join("\t"));
  }

  function materialize(table: ChildTable): JsonRoot {
    const value = readTable(table.lines, 0, table.lines.length - 1, table.keyed, table.rowDepth);
    const rows = Array.isArray(value) ? value : Object.values(value);
    for (const child of table.children.values()) {
      if (!child.groups.size) throw new SyntaxError("Missing child rows.");
      const values = materialize(child.table);
      if (!Array.isArray(values)) throw new SyntaxError("Expected child rows.");
      for (const [index, { start, end }] of child.groups) {
        const row = rows[index];
        if (!object(row) || !Object.hasOwn(row, child.field) || row[child.field] !== 0) {
          throw new SyntaxError("Missing child cell.");
        }
        row[child.field] = values.slice(start, end);
      }
    }
    return value;
  }

  const table = readHeader(0, keyed, rowDepth);
  for (let index = 0; index < count; index++) readRow(table, 0);
  if (indentOf(lines[cursor]) > 0) throw new SyntaxError("Wrong child indentation or row count.");
  return { value: materialize(table), next: cursor, tagged };
}
