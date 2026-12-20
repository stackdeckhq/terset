import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { decode, encode, readRows, readRowsStream, rulesFor, writePrompt, type JsonRoot, type WriteColumn } from "../src/index.ts";

const suiteDir = new URL("../../../conformance/1.6/", import.meta.url);
const sharedCases = JSON.parse(readFileSync(new URL("cases.json", suiteDir), "utf8")) as { name: string; input: JsonRoot; encoded: string }[];
const sharedRejections = JSON.parse(readFileSync(new URL("rejections.json", suiteDir), "utf8")) as string[];

it("passes the shared conformance/1.6/ cases and rejections", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", suiteDir), "utf8")) as { formatVersion: string };
  assert.equal(manifest.formatVersion, "1.6");
  for (const { name, input, encoded } of sharedCases) {
    assert.equal(encode(input, { format: "1.6" }), encoded, name);
    assert.equal(JSON.stringify(decode(encoded)), JSON.stringify(input), `${name}: decode`);
  }
  for (const text of sharedRejections) {
    assert.throws(() => decode(text), SyntaxError);
    assert.throws(() => rulesFor(text), SyntaxError);
  }
});

function roundTrip16(input: JsonRoot): string {
  const text = encode(input, { format: "1.6" });
  const decoded = decode(text);
  assert.deepEqual(decoded, input);
  assert.equal(JSON.stringify(decoded), JSON.stringify(input), "key order preserved");
  assert.equal(encode(decoded, { format: "1.6" }), text, "deterministic");
  return text;
}

it("hoists constant columns (==) and preserves exact key order and mutable isolation", () => {
  const input = {
    features: Array.from({ length: 10 }, (_, i) => ({
      type: "Feature",
      code: `c-${i * 3}`,
      tags: [],
      active: true,
      meta: { source: "api" },
    })),
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("type==Feature"));
  assert.ok(text.includes("tags==[]"));
  assert.ok(text.includes("active==true"));
  assert.ok(text.includes("meta.source==api"));
  assert.ok(rulesFor(text).includes("col==v is constant for all rows (omitted)."));
  // Decoded rows must not share mutable array references
  const decoded = decode(text) as { features: { tags: unknown[] }[] };
  decoded.features[0]!.tags.push("x");
  assert.deepEqual(decoded.features[1]!.tags, []);
});

it("hoists integer, zero-padded string, and ISO-8601 timestamp sequences (+=)", () => {
  const input = {
    events: Array.from({ length: 12 }, (_, i) => ({
      seq: 100 + i * 5,
      id: `ORD-${String(30001 + i)}`,
      numId: String(1 + i).padStart(4, "0"),
      ts: new Date(Date.parse("2026-10-01T00:00:00.000Z") + i * 60_000).toISOString(),
      val: i * i,
    })),
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("seq+=100,5"));
  assert.ok(text.includes("id+=ORD-30001"));
  assert.ok(text.includes("numId+=0001"));
  assert.ok(text.includes("ts+=2026-10-01T00:00:00.000Z,1m"));
  assert.ok(rulesFor(text).includes("col+=s[,d] generates a sequence by d (default +1, omitted)."));
});

it("factors string templates (~pre*suf), string-typed columns (~*), and template+default (~pre*suf=def)", () => {
  const names = ["ada", "ben", "chen", "dara", "eli", "fay", "gus", "hana", "ian", "jules"];
  const modes = ["0644", "0644", "0644", "0644", "0600", "0755", "0644", "0600", "0644", "0755"];
  const input = {
    files: modes.map((mode, i) => ({
      email: `${names[i]}@example.com`,
      mode,
      kind: i === 2 ? "link" : "file",
    })),
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("email~*@example.com"));
  assert.ok(text.includes("mode~0*=644"));
  assert.ok(text.includes("kind=file"));
  const rules = rulesFor(text);
  assert.ok(rules.includes("col~p*s (or col~p*m*s with left|right) wraps cells as text."));
  assert.ok(rules.includes("col=v sets blank default v."));
});

it("flattens nullable nested objects (a?.b) alongside absent objects and trims trailing empty cells", () => {
  const input: JsonRoot = {
    orders: Array.from({ length: 10 }, (_, i) => {
      const row: Record<string, string | { city: string; zip: string } | null> = { id: `ORD-${String(100 + i)}` };
      if (i === 2) row.ship = null;
      else if (i !== 5) row.ship = { city: `City${i}`, zip: `1000${i}` };
      if (i === 0) row.note = "rush";
      return row;
    }),
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("ship?.city\tship.zip"));
  assert.ok(rulesFor(text).includes("a?.b=null sets a to null."));
  // Rows without `note` should have trailing tabs trimmed
  const lines = text.split("\n");
  assert.ok(!lines[3]!.endsWith("\t"));
});

it("combines child tables with Format 1.6 modifiers", () => {
  const input = {
    orders: Array.from({ length: 15 }, (_, i) => ({
      id: `ORD-${String(1000 + i)}`,
      currency: i % 5 === 0 ? "EUR" : "USD",
      ship: i === 3 ? null : { city: `City${i}`, zip: `400${i}` },
      lines: [
        { sku: `SKU-${i}`, qty: 1, price: 10 + i },
        { sku: `SKU-${i + 1}`, qty: 1, price: 20 + i },
      ],
    })),
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("id+=ORD-1000"));
  assert.ok(text.includes("currency=USD"));
  assert.ok(text.includes("lines[]"));
  assert.ok(text.includes("qty==1"));
});

it("rejects malformed or noncanonical Format 1.6 headers and rows", () => {
  const bad = [
    "[3]\na==\n\n\n",
    "[3]\na+=\n\n\n",
    "[3]\na+=abc\n\n\n",
    "[3]\na+=1,0\n\n\n",
    "[3]\na~noprefix\n1\n2\n3",
    "[3]\na=\n1\n2\n3",
    "[3]\na?.b\ta.c\nnull\t1\nx\t2\ny\t3",
  ];
  for (const text of bad) {
    assert.throws(() => decode(text), SyntaxError, `Expected rejection for: ${JSON.stringify(text)}`);
    assert.throws(() => rulesFor(text), SyntaxError);
  }
});

it("matches Python byte-for-byte on Format 1.6 inputs and rules", () => {
  const samples: JsonRoot[] = [
    {
      rows: Array.from({ length: 12 }, (_, i) => ({
        id: `u${String(i + 1).padStart(4, "0")}`,
        domain: `user${i}@example.com`,
        active: i !== 3,
        role: "member",
        addr: i === 1 ? null : { city: `C${i}`, zip: `00${i}` },
      })),
    },
    {
      metrics: Array.from({ length: 10 }, (_, i) => ({
        ts: new Date(Date.parse("2026-10-01T00:00:00.000Z") + i * 60_000).toISOString(),
        host: i % 4 === 0 ? "web-2" : "web-1",
        ok: true,
        cpu: 10 + i,
      })),
    },
  ];
  const jsResults = samples.map(s => {
    const encoded = encode(s, { format: "1.6" });
    return [encoded, rulesFor(encoded)];
  });
  const py = spawnSync("python3", ["-B", "-c", `
import json, sys
sys.path.insert(0, "packages/terset-py/src")
from terset import decode, encode, rules_for
inputs = json.loads(sys.stdin.read())
out = []
for x in inputs:
    t = encode(x, format="1.6")
    assert json.dumps(decode(t), ensure_ascii=False) == json.dumps(x, ensure_ascii=False)
    out.append([t, rules_for(t)])
print(json.dumps(out))
`], { input: JSON.stringify(samples), encoding: "utf8", cwd: new URL("../../../", import.meta.url) });
  assert.equal(py.status, 0, py.stderr);
  assert.deepEqual(JSON.parse(py.stdout), jsResults);
});

it("supports Write Profile v2 compact mode, defaults, prefixes/suffixes, nullable, and trimmed tabs", () => {
  const columns: WriteColumn[] = [
    { path: "id", type: "string", prefix: "item-" },
    { path: "email", type: "string", suffix: "@example.com" },
    { path: "active", type: "boolean", default: true },
    { path: "note", type: "string", nullable: true },
  ];
  const prompt = writePrompt(columns, { compact: true });
  assert.ok(prompt.includes("---"));
  assert.ok(prompt.includes("omit item-*"));
  assert.ok(prompt.includes("omit *@example.com"));
  assert.ok(prompt.includes("blank=true"));
  assert.ok(prompt.includes("Omit trailing tabs."));

  const answer = [
    "1\tada",
    "2\tben\t0\tlate",
    "3\tchen\t1\tnull",
    "---",
  ].join("\n");
  const rows = readRows(answer, columns, { compact: true });
  assert.deepEqual(rows, [
    { id: "item-1", email: "ada@example.com", active: true },
    { id: "item-2", email: "ben@example.com", active: false, note: "late" },
    { id: "item-3", email: "chen@example.com", active: true, note: null },
  ]);
});

it("factors 2-slot interior constant templates (~pre*mid*suf) and sparse nested objects", () => {
  const input: JsonRoot = {
    forecast: [
      { validTime: "2026-11-17T16:00:00+00:00/PT1H", loc: { city: "Porto", zip: "4050" } },
      { validTime: "2026-11-17T17:00:00+00:00/PT1H", loc: { city: "Lagos", zip: "1012", apt: "4B" } },
      { validTime: "2026-11-17T18:00:00+00:00/PT2H", loc: { city: "Osaka", zip: "5300" } },
      { validTime: "2026-11-18T00:00:00+00:00/PT3H", loc: { city: "Tokyo", zip: "1000", apt: "9A" } },
    ],
  };
  const text = roundTrip16(input);
  assert.ok(text.includes("validTime~2026-11-1*:00:00+00:00/PT*H"));
  assert.ok(text.includes("loc.city\tloc.zip~*\tloc.apt"));
  assert.ok(text.includes("7T16|1"));
});

it("streams Write Profile v2 rows incrementally via readRowsStream", async () => {
  const columns: WriteColumn[] = [
    { path: "id", type: "string", prefix: "item-" },
    { path: "qty", type: "number" },
    { path: "active", type: "boolean", default: true },
  ];
  // Simulate arbitrary LLM token chunks splitting mid-line and mid-fence
  const chunks = ["```tsv\n1\t", "10\n2\t", "25\t0\r\n3\t", "5\n--\n".replace("--", "---"), "```\n"];
  const streamed = [];
  for await (const row of readRowsStream(chunks, columns, { compact: true })) {
    streamed.push(row);
  }
  assert.deepEqual(streamed, [
    { id: "item-1", qty: 10, active: true },
    { id: "item-2", qty: 25, active: false },
    { id: "item-3", qty: 5, active: true },
  ]);
  await assert.rejects(async () => {
    const seen = [];
    for await (const row of readRowsStream(["1\t10\n"], columns, { compact: true })) seen.push(row);
  }, SyntaxError);
});

it("yields provisional rows before EOF then rejects truncated streams", async () => {
  for (const compact of [false, true]) {
    for (const fenced of [false, true]) {
      let eof = false;
      function* chunks() {
        if (fenced) yield "```tsv\n";
        yield "pear\n";
        if (fenced) yield compact ? "---\n" : "END_ROWS\n";
        eof = true;
      }
      const rows = readRowsStream(chunks(), [{ path: "label", type: "string" }], { compact });
      assert.deepEqual(await rows.next(), { value: { label: "pear" }, done: false });
      assert.equal(eof, false);
      await assert.rejects(rows.next(), SyntaxError);
      assert.equal(eof, true);
    }
  }
});
