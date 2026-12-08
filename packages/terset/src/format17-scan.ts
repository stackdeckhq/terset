import { noteCell, type RuleFeature } from "./cell-syntax.ts";
import { CHILD_SUFFIX, CHILD_TAG, matchEntry, NAMED_MARKER, quotedEnd } from "./entry-syntax.ts";

export interface CandidateExtensions {
  paths: boolean;
  children: boolean;
  compact16: boolean;
}

export interface HeaderMeta {
  kind: "none" | "const" | "seq" | "templateOne" | "templateMid" | "default" | "iso";
  hasDefault: boolean;
  nested: boolean;
  nullableNested: boolean;
}

interface ChildScan {
  position: number;
  table: ScanChildTable;
}

interface ScanChildTable {
  lines: string[];
  keyed: boolean;
  width: number;
  trimmed: boolean;
  children: Map<string, ChildScan>;
}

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

export function classifyHeader(raw: string): HeaderMeta {
  let baseEnd: number;
  let nested = false;
  let nullableNested = false;
  if (raw.startsWith('"')) {
    baseEnd = quotedEnd(raw);
    if (baseEnd < 0) baseEnd = raw.length;
  } else {
    let pos = 0;
    while (pos < raw.length) {
      const ch = raw[pos];
      if (ch === "=" || ch === "+" || ch === "~" || ch === "@") break;
      pos++;
    }
    baseEnd = pos;
    const base = raw.slice(0, baseEnd);
    nullableNested = base.includes("?.");
    nested = base.includes(".");
  }
  const rest = raw.slice(baseEnd);
  if (rest === "") return { kind: "none", hasDefault: false, nested, nullableNested };
  if (rest.startsWith("@")) return { kind: "iso", hasDefault: false, nested, nullableNested };
  if (rest.startsWith("==")) return { kind: "const", hasDefault: false, nested, nullableNested };
  if (rest.startsWith("+=")) return { kind: "seq", hasDefault: false, nested, nullableNested };
  if (rest.startsWith("~")) {
    const body = rest.slice(1);
    const star = body.indexOf("*");
    const afterStar = star >= 0 ? body.slice(star + 1) : "";
    const star2 = afterStar.indexOf("*");
    const tail = star2 >= 0 ? afterStar.slice(star2 + 1) : afterStar;
    return {
      kind: star2 >= 0 ? "templateMid" : "templateOne",
      hasDefault: tail.includes("="),
      nested,
      nullableNested,
    };
  }
  return { kind: "default", hasDefault: true, nested, nullableNested };
}

export const isHoistedMeta = (meta: HeaderMeta): boolean => meta.kind === "const" || meta.kind === "seq";

function namedCellValue(text: string): string {
  const end = text.startsWith('"') ? quotedEnd(text) : text.indexOf("=");
  return end >= 0 && text[end] === "=" ? text.slice(end + 1) : text;
}

function scanTable(
  lines: string[],
  start: number,
  count: number,
  keyed: boolean,
  features: Set<RuleFeature>,
  extensions: CandidateExtensions,
): void {
  const rawHeader = lines[start] ?? "";
  const fields = rawHeader.split("\t");
  if (keyed) fields.shift();
  const named = fields.at(-1) === NAMED_MARKER;
  if (named) fields.pop();
  const parsed = fields.map(classifyHeader);
  let hasMod = false;
  for (const meta of parsed) {
    if (meta.nested) features.add("nested");
    if (meta.nullableNested) {
      hasMod = true;
      features.add("nullableNested");
    }
    if (meta.kind === "none") continue;
    hasMod = true;
    if (meta.kind === "const") features.add("constCol");
    else if (meta.kind === "seq") features.add("seqCol");
    else if (meta.kind === "templateOne" || meta.kind === "templateMid") {
      features.add("templateCol");
      features.add(meta.kind);
      if (meta.hasDefault) features.add("defaultCol");
    } else features.add(meta.kind === "iso" ? "iso" : "defaultCol");
  }
  if (hasMod) extensions.compact16 = true;
  features.add("table");
  if (named) features.add("named");
  if (keyed) features.add("keyed");
  const ids = !keyed && fields[0] === "id";
  if (ids) features.add("id");
  const activeCount = parsed.reduce((n, meta) => n + (isHoistedMeta(meta) ? 0 : 1), 0);
  const breakRows = new Set<number>();
  if (named && !keyed && !hasMod && fields.length > 1) {
    for (let index = 0; index < count; index++) {
      const cells = (lines[start + 1 + index] ?? "").split("\t", fields.length);
      if (cells.length === fields.length) continue;
      breakRows.add(index);
      for (const rawCell of (lines[start + 1 + index] ?? "").split("\t")) {
        noteCell(namedCellValue(rawCell), features);
      }
    }
  }
  const prefixes = breakRows.size ? fields.map(field => field + "=") : [];
  if (breakRows.size) {
    features.add("empty");
    features.add("breakRow");
  }
  const expected = activeCount + (keyed ? 1 : 0);
  const allowTrim = hasMod && !named;
  for (let index = 0; index < count; index++) {
    if (breakRows.has(index)) continue;
    const line = lines[start + 1 + index] ?? "";
    const cells = ((named && activeCount === 0 && !keyed) || (allowTrim && activeCount === 0 && !keyed)) && line === ""
      ? [] : (allowTrim && line === "" ? [] : line.split("\t"));
    if (allowTrim) {
      while (cells.length < expected) cells.push("");
    }
    if (keyed) cells.shift();
    let activeIdx = 0;
    for (let column = 0; column < parsed.length; column++) {
      const meta = parsed[column];
      if (!meta || isHoistedMeta(meta)) continue;
      let raw = cells[activeIdx++] ?? "";
      if (raw === "") {
        if (meta.kind === "default" || ((meta.kind === "templateOne" || meta.kind === "templateMid") && meta.hasDefault)) {
          continue;
        }
        noteCell(raw, features);
        continue;
      }
      if (meta.kind === "templateOne" || meta.kind === "templateMid") {
        if (raw.startsWith('"')) features.add("quoted");
        continue;
      }
      if (meta.kind === "iso") continue;
      if (meta.kind === "default") {
        noteCell(raw, features);
        continue;
      }
      if (meta.nullableNested && raw === "null") continue;
      const prefix = prefixes[column];
      if (prefix !== undefined && raw.startsWith(prefix)) {
        raw = raw.slice(prefix.length);
        features.add("labeledCell");
      }
      if (!(column === 0 && ids)) noteCell(raw, features);
    }
    for (let column = activeCount; column < cells.length; column++) {
      const rawCell = cells[column];
      if (rawCell !== undefined) noteCell(namedCellValue(rawCell), features);
    }
  }
}

function indentOf(line: string | undefined): number {
  if (line === undefined) return -1;
  let depth = 0;
  while (line[depth] === " ") depth++;
  return depth;
}

function scanChildBlock(
  lines: string[],
  start: number,
  count: number,
  keyed: boolean,
  features: Set<RuleFeature>,
  extensions: CandidateExtensions,
): number {
  let cursor = start;
  const state = { tagged: false };

  function take(depth: number): string {
    return (lines[cursor++] ?? "").slice(depth);
  }

  function readHeader(depth: number, isKeyed: boolean): ScanChildTable {
    const headings = take(depth).split("\t");
    const named = headings.at(-1) === NAMED_MARKER;
    const posCount = headings.length - (named ? 1 : 0);
    const children = new Map<string, ChildScan>();
    let activePos = 0;
    let hasMod = false;
    for (let position = 0; position < posCount; position++) {
      const heading = headings[position] ?? "";
      if (isKeyed && position === 0) {
        activePos++;
        continue;
      }
      if (isChildColumnHeading(heading)) {
        const name = heading.slice(0, -CHILD_SUFFIX.length);
        headings[position] = name;
        children.set(name, { position: activePos, table: readHeader(depth + 1, false) });
        activePos++;
        continue;
      }
      const meta = classifyHeader(heading);
      if (meta.kind !== "none" || meta.nullableNested) hasMod = true;
      if (!isHoistedMeta(meta)) activePos++;
    }
    return { lines: [headings.join("\t")], keyed: isKeyed, width: activePos, trimmed: hasMod && !named, children };
  }

  function readRow(table: ScanChildTable, depth: number): void {
    const raw = take(depth);
    const omitted = new Set<number>();
    while (indentOf(lines[cursor]) === depth + 1) {
      let child: ChildScan | undefined;
      if (table.children.size > 1) {
        const tag = take(depth + 1);
        child = table.children.get(tag.slice(CHILD_TAG.length));
        state.tagged = true;
      } else {
        child = table.children.values().next().value;
      }
      if (!child) break;
      const before = cursor;
      while (indentOf(lines[cursor]) === depth + 1 && !lines[cursor]?.startsWith(CHILD_TAG, depth + 1)) {
        readRow(child.table, depth + 1);
      }
      if (cursor === before) break;
      omitted.add(child.position);
    }
    if (!omitted.size) {
      table.lines.push(raw);
      return;
    }
    const cells = raw === "" && (omitted.size === table.width || table.trimmed) ? [] : raw.split("\t");
    const restored: string[] = [];
    let cell = 0;
    const totalPositions = table.trimmed ? Math.max(table.width, cells.length + omitted.size) : cells.length + omitted.size;
    for (let position = 0; position < totalPositions; position++) {
      restored.push(omitted.has(position) ? "0" : (cell < cells.length ? (cells[cell++] ?? "") : ""));
    }
    if (table.trimmed) {
      while (restored.length > 0 && restored[restored.length - 1] === "") restored.pop();
    }
    table.lines.push(restored.join("\t"));
  }

  function scanTree(table: ScanChildTable): void {
    scanTable(table.lines, 0, table.lines.length - 1, table.keyed, features, extensions);
    for (const child of table.children.values()) scanTree(child.table);
  }

  const root = readHeader(0, keyed);
  for (let index = 0; index < count; index++) readRow(root, 0);
  extensions.children = true;
  features.add("child");
  if (state.tagged) features.add("childTag");
  scanTree(root);
  return cursor;
}

/** Collect rule features and legacy extension flags for an encoder-produced document. */
export function scanDocumentFeatures(text: string, hasInlineBareWords: boolean): { features: Set<RuleFeature>; extensions: CandidateExtensions } {
  const features = new Set<RuleFeature>();
  const extensions: CandidateExtensions = { paths: false, children: false, compact16: false };
  if (hasInlineBareWords) features.add("inline");
  if (text === "{}") return { features, extensions };
  const lines = text.split("\n");
  const rootCount = lines.length > 1 ? /^\[(\d+)\]$/u.exec(lines[0] ?? "") : null;
  if (rootCount) {
    const count = Number(rootCount[1]);
    if (hasChildHeading(lines[1])) scanChildBlock(lines, 1, count, false, features, extensions);
    else scanTable(lines, 1, count, false, features, extensions);
    return { features, extensions };
  }
  if (text.startsWith("[")) return { features, extensions };
  let index = 0;
  while (index < lines.length) {
    const match = matchEntry(lines[index++] ?? "", true);
    if (!match) break;
    if (match.keys.length > 1) {
      extensions.paths = true;
      features.add("path");
    }
    const countText = match.listCount ?? match.keyedCount;
    if (countText !== undefined) {
      const count = Number(countText);
      const keyed = match.keyedCount !== undefined;
      if (hasChildHeading(lines[index])) index = scanChildBlock(lines, index, count, keyed, features, extensions);
      else {
        scanTable(lines, index, count, keyed, features, extensions);
        index += count + 1;
      }
    } else if (match.rest.slice(1).startsWith('"')) {
      features.add("quoted");
    }
  }
  return { features, extensions };
}
