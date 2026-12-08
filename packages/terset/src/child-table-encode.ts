import { CHILD_SUFFIX, CHILD_TAG, MAX_CHILD_DEPTH, matchEntry, object, quotedEnd, readKey } from "./entry-syntax.ts";
import { planTable, tableHeader, type Compact16Stats } from "./table-encode.ts";
import type { JsonObject, JsonRoot, JsonValue } from "./terset.ts";

interface RowRange { start: number; end: number }
interface ChildCandidate {
  rows: JsonObject[];
  groups: Map<number, RowRange>;
}
interface ChildColumn {
  groups: Map<number, RowRange>;
  table: ChildTable;
}
interface ChildTable {
  header: string;
  rows: string[];
  trimTrailing: boolean;
  children: Map<string, ChildColumn>;
  groups: Map<number, { heading: string; position: number; range: RowRange; table: ChildTable }[]>;
}
type WriteCell = (value: JsonValue) => string;

function listOfRows(value: JsonValue): value is JsonObject[] {
  return Array.isArray(value) && value.length > 0 && value.every(object);
}

// compact16 enables 1.6 column modifiers; stats.profile17 adds the 1.7 choices.
interface ChildProfile { compact16: boolean; stats?: Compact16Stats }

function collectChildren(rows: JsonObject[], depth: number, writeCell: WriteCell, profile: ChildProfile): Map<string, ChildColumn> {
  const candidates = new Map<string, ChildCandidate>();
  const blocked = new Set<string>();
  for (const [index, row] of rows.entries()) {
    for (const [field, value] of Object.entries(row)) {
      if (value !== null && !Array.isArray(value)) blocked.add(field);
      if (blocked.has(field) || !listOfRows(value)) continue;
      let candidate = candidates.get(field);
      if (!candidate) {
        candidate = { rows: [], groups: new Map() };
        candidates.set(field, candidate);
      }
      const start = candidate.rows.length;
      for (const child of value) candidate.rows.push(child);
      candidate.groups.set(index, { start, end: candidate.rows.length });
    }
  }
  const children = new Map<string, ChildColumn>();
  for (const [field, candidate] of candidates) {
    if (blocked.has(field)) continue;
    const table = planChildTable(candidate.rows, [], depth + 1, writeCell, profile);
    if (table) children.set(field, { groups: candidate.groups, table });
  }
  return children;
}

function planChildTable(rows: JsonObject[], keys: string[], depth: number, writeCell: WriteCell, profile: ChildProfile): ChildTable | null {
  const { compact16, stats } = profile;
  const children = depth < MAX_CHILD_DEPTH ? collectChildren(rows, depth, writeCell, profile) : new Map<string, ChildColumn>();
  for (;;) {
    if (depth === 0 && !children.size) return null;
    const projected = children.size ? rows.map((row, index) => Object.fromEntries(
      Object.entries(row).map(([field, value]) => [field, children.get(field)?.groups.has(index) ? 0 : value]),
    )) : rows;
    const skipMod = children.size ? new Set(children.keys()) : undefined;
    const plan = planTable(projected, "1.4", keys, Infinity, writeCell, depth > 0, compact16, skipMod, stats);
    if (!plan) return null;
    const groups: ChildTable["groups"] = new Map();
    const ordered: ChildTable["children"] = new Map();
    const headings = plan.headings.map((heading, position) => {
      if (!children.size || (keys.length && position === 0)) return heading;
      const activePos = plan.activePositions[position] ?? -1;
      if (activePos < 0) return heading;
      const quoted = heading.startsWith('"');
      if (quoted ? quotedEnd(heading) !== heading.length : heading.includes(".") || heading.includes("=") || heading.includes("~") || heading.includes("+")) {
        return heading;
      }
      const field = quoted ? readKey(heading) : heading;
      const child = children.get(field);
      if (!child) return heading;
      for (const index of child.groups.keys()) if (plan.breakRows.has(index)) return heading;
      ordered.set(field, child);
      for (const [index, range] of child.groups) {
        const group = { heading, position: activePos, range, table: child.table };
        const siblings = groups.get(index);
        if (siblings) siblings.push(group);
        else groups.set(index, [group]);
      }
      return heading + CHILD_SUFFIX;
    });
    if (ordered.size === children.size) {
      const trimTrailing = compact16 && !plan.named && plan.headings.some((h, i) => plan.activePositions[i] === -1 || h.includes("~") || h.includes("=") || h.includes("?."));
      return { header: tableHeader(headings, plan.named), rows: plan.rows, trimTrailing, children: ordered, groups };
    }
    // Columns that land in the named tail or on break rows keep their cells.
    for (const field of children.keys()) if (!ordered.has(field)) children.delete(field);
  }
}

function renderChildTable(table: ChildTable): string {
  const out: string[] = [];
  function writeHeaders(plan: ChildTable, indent: string): void {
    out.push(indent + plan.header);
    for (const child of plan.children.values()) writeHeaders(child.table, indent + " ");
  }
  function writeRows(plan: ChildTable, range: RowRange, indent: string): void {
    for (const [offset, row] of plan.rows.slice(range.start, range.end).entries()) {
      const groups = plan.groups.get(range.start + offset);
      if (!groups) {
        out.push(indent + row);
        continue;
      }
      const omitted = new Set(groups.map(group => group.position));
      const kept = row.split("\t").filter((_, position) => !omitted.has(position));
      if (plan.trimTrailing) {
        while (kept.length > 0 && kept[kept.length - 1] === "") kept.pop();
      }
      out.push(indent + kept.join("\t"));
      for (const group of groups) {
        if (plan.children.size > 1) out.push(indent + " " + CHILD_TAG + group.heading);
        writeRows(group.table, group.range, indent + " ");
      }
    }
  }
  writeHeaders(table, "");
  writeRows(table, { start: 0, end: table.rows.length }, "");
  return out.join("\n");
}

export function childTableCandidate(value: JsonRoot, baseline: string, writeCell: WriteCell, compact16 = false, profile17 = false): string {
  // A separate stats object, so child planning never changes the caller's 1.6 counts.
  const profile: ChildProfile = profile17 ? { compact16, stats: { used16: false, savedBytes: 0, profile17 } } : { compact16 };
  if (Array.isArray(value)) {
    if (value.length < 2 || !listOfRows(value)) return baseline;
    const table = planChildTable(value, [], 0, writeCell, profile);
    return table ? `[${value.length}]\n${renderChildTable(table)}` : baseline;
  }
  if (baseline === "{}") return baseline;
  // The 1.4 document has already settled the entry paths and keyed blocks.
  const lines = baseline.split("\n");
  const parts: string[] = [];
  for (let index = 0, line = lines[index]; line !== undefined; line = lines[index]) {
    const match = matchEntry(line, true);
    if (!match) return baseline;
    const count = match.listCount ?? match.keyedCount;
    const next = count === undefined ? index + 1 : index + Number(count) + 2;
    let entry: JsonValue | undefined = value;
    for (const key of match.keys) entry = object(entry) ? entry[readKey(key)] : undefined;
    const keys = match.keyedCount !== undefined && object(entry) ? Object.keys(entry) : [];
    const rows = keys.length && object(entry) ? Object.values(entry) : entry;
    const table = Array.isArray(rows) && rows.length >= 2 && listOfRows(rows) ? planChildTable(rows, keys, 0, writeCell, profile) : null;
    if (table) {
      const name = match.keys.join("/");
      const count = keys.length ? `{${keys.length}}` : `[${table.rows.length}]`;
      parts.push(`${name}${count}:\n${renderChildTable(table)}`);
    } else {
      parts.push(lines.slice(index, next).join("\n"));
    }
    index = next;
  }
  return parts.join("\n");
}
