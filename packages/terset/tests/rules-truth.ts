import { encode, type FormatVersion, type JsonObject, type JsonRoot, type JsonValue } from "../src/index.ts";

// Written out here, not derived from RULES, so a changed sentence fails a test.
export const SENTENCES = {
  table: "Tables use tab-separated headers and rows.",
  empty: "Empty cells mean absent.",
  named: "After the header columns, a row lists its other fields as name=value. A field a row does not list is absent.",
  breakRow: "A row with fewer cells than the header lists all its fields as name=value.",
  quoted: "JSON quotes distinguish numeric, boolean or null text from scalars.",
  json: "Nested cells use JSON.",
  id: "A leading bare id header marks string IDs.",
  keyed: "name{N} has N entries; the @key column holds each entry's key and is not a field.",
  nested: "Header a.b is field b in object a.",
  path: "Key a/b is field b in object a.",
  labeledCell: "A cell written as name=value under its own column belongs to that column.",
};

function object(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const segment = (key: string): boolean => /^[A-Za-z_$][A-Za-z0-9_$-]*$/.test(key);
const rootField = /^(?:"(?:[^"\\]|\\[^\n\r\u2028\u2029])*"|[A-Za-z_$][A-Za-z0-9_$.-]*)(?:\[\d+\]|\{\d+\})?:[\s\S]*$/;

// Inspect source columns recursively. Uniform objects become dotted columns.
function columns(path: string[], values: (JsonValue | undefined)[]): { path: string[]; values: (JsonValue | undefined)[] }[] {
  const first = values[0];
  if (path.length < 8 && path.every(segment) && object(first)) {
    const keys = Object.keys(first);
    if (keys.length && keys.every(segment) && values.every(value => object(value)
      && JSON.stringify(Object.keys(value)) === JSON.stringify(keys))) {
      return keys.flatMap(key => columns([...path, key], values.map(value => object(value) ? value[key] : undefined)));
    }
  }
  return [{ path, values }];
}

// Derive the feature truth from source values and the encoder's choice of table,
// without parsing any header or consulting the decoder's feature collector.
export function encoderRules(input: JsonRoot, format: Exclude<FormatVersion, "1.2"> = "1.1"): string {
  const features = new Set<string>();
  const quoted = (value: JsonValue | undefined): boolean => typeof value === "string"
    && encode({ value }).startsWith('value: "');
  const candidates = Array.isArray(input) ? [input] : Object.values(input);
  for (const value of candidates) {
    const encoded = encode({ candidate: value }, { format });
    const list = Array.isArray(value) && encoded.startsWith("candidate[");
    const map = object(value) && encoded.startsWith("candidate{");
    if (!list && !map) {
      if (!Array.isArray(input) && quoted(value)) features.add("quoted");
      continue;
    }
    features.add("table");
    if (map) features.add("keyed");
    const rows = (Array.isArray(value) ? value : object(value) ? Object.values(value) : []).filter(object);
    const allFields = [...new Set(rows.flatMap(row => Object.keys(row)))];
    // In 1.1, a field some row lacks and every field that any row lists after
    // it become name=value cells. The rest stay positional columns.
    const later = new Set<string>();
    if (format === "1.1") {
      const sparse = new Set(allFields.filter(field => rows.some(row => !Object.hasOwn(row, field))));
      for (const row of rows) {
        let seen = false;
        for (const key of Object.keys(row)) if ((seen ||= sparse.has(key))) later.add(key);
      }
      for (const field of sparse) later.add(field);
    }
    if (later.size) {
      features.add("named");
      for (const row of rows) for (const key of Object.keys(row)) if (later.has(key)) {
        if (quoted(row[key])) features.add("quoted");
        if (object(row[key]) || Array.isArray(row[key])) features.add("json");
      }
    }
    const fields = allFields.filter(field => !later.has(field));
    const cells = fields.flatMap(field => columns([field], rows.map(row => Object.hasOwn(row, field) ? row[field] : undefined)));
    // Every row starting with id makes it the first field in any valid order.
    const ids = list && cells.some(column => column.path.length === 1 && column.path[0] === "id")
      && rows.every(row => Object.keys(row)[0] === "id" && typeof row.id === "string"
        && row.id.length > 0 && row.id.trim() === row.id && !/[\u0000-\u001f\u007f\u0085\u2028\u2029\ud800-\udfff]/u.test(row.id)
        && (cells.length > 1 || !rootField.test(row.id)));
    if (ids) features.add("id");
    for (const column of cells) {
      if (column.path.length > 1) features.add("nested");
      if (ids && column.path.length === 1 && column.path[0] === "id") continue;
      for (const cell of column.values) {
        if (cell === undefined) features.add("empty");
        if (quoted(cell) || (list && cells.length === 1 && typeof cell === "string" && rootField.test(cell))) features.add("quoted");
        if (object(cell) || Array.isArray(cell)) features.add("json");
      }
    }
  }
  return Object.entries(SENTENCES).flatMap(([feature, sentence]) => features.has(feature) ? [sentence] : []).join(" ");
}
