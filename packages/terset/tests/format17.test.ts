import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { estimateTokens } from "../src/format17-dict.ts";
import { inlineText } from "../src/format17-inline.ts";
import { rules17 } from "../src/format17-rules.ts";
import { decode, encode, rulesFor, type JsonRoot } from "../src/index.ts";

const enc17 = (value: JsonRoot): string => encode(value, { format: "1.7" });

function roundTrip(value: JsonRoot): string {
  const text = enc17(value);
  assert.equal(JSON.stringify(decode(text)), JSON.stringify(value), text);
  rulesFor(text);
  return text;
}

describe("format 1.7 options", () => {
  it("writes 1.7 by default and accepts 1.6 explicitly", () => {
    const rows = [{ a: 1, b: "x" }, { a: 2, b: "y" }];
    assert.equal(encode(rows), encode(rows, { format: "1.7" }));
    assert.equal(decode(encode(rows, { format: "1.6" })).length, 2);
    assert.throws(() => encode(rows, { format: "1.8" as "1.7" }), TypeError);
    roundTrip(rows);
  });
});

describe("format 1.7 inline framing", () => {
  const words = ["alpha", "beta", "gamma", "delta", "omega", "sigma", "kappa", "theta"];

  it("writes bare object and array framing for nested values", () => {
    const value = { app: { server: { host: "0.0.0.0", port: 8080, tags: ["alpha", "beta"] }, zones: { east: words, west: words.slice(2), main: { mode: "fast", tier: "gold" } } } };
    const text = roundTrip(value);
    assert.ok(text.includes("{host:0.0.0.0,port:8080,tags:[alpha,beta]}"), text);
    assert.match(rulesFor(text), /Unquoted/u);
  });

  it("keeps compact JSON when inline framing does not pay for its rule", () => {
    const value = { app: { port: 8080, on: true } };
    const text = roundTrip(value);
    assert.doesNotMatch(rulesFor(text), /Unquoted/u);
  });

  it("writes mixed root arrays inline and keeps scalar lookalikes quoted", () => {
    const pad = Array.from({ length: 100 }, (_, i) => `w${i}`);
    const value: JsonRoot = [89, "alpha", true, null, 2.5, "true", "01", "null", "a,b", "a:b", "", [], {}, { "": 1, "x y": "p q" }, " pad", "{x}", "[y]", "-0", "1e5", "Infinity", "say \"hi\"", ...pad];
    const text = roundTrip(value);
    assert.ok(text.startsWith("[89,alpha,true,null,2.5,\"true\",\"01\",\"null\",\"a,b\",\"a:b\",\"\",[],{}"), text);
  });

  it("preserves special own keys, control characters and lone surrogates", () => {
    const special = JSON.parse('{"__proto__":{"constructor":"x","prototype":["y","z"]},"t":["a\\tb","c\\nd","e\\rf","\\ud800","g"]}') as JsonRoot;
    const text = roundTrip(special);
    const back = decode(text) as Record<string, unknown>;
    assert.ok(Object.hasOwn(back, "__proto__"));
    assert.equal(Object.getPrototypeOf(back), Object.prototype);
  });

  it("rejects noncanonical inline text", () => {
    const pad = Array.from({ length: 100 }, (_, i) => `w${i}`);
    const text = roundTrip({ a: { b: ["x", "y"], c: 1, d: words, e: { f: "fast", g: "gold", h: pad } } });
    for (const bad of [
      text.replace("[x,y]", '["x",y]'),
      text.replace("c:1", "c:1.0"),
      text.replace("c:1", "c:01"),
      text.replace("{b:", "{ b:"),
      text.replace("[x,y]", "[x,y,]"),
      text.replace("c:1,", "c:1,c:2,"),
      text.replace("f:fast", "f:\"fast\""),
    ]) {
      assert.notEqual(bad, text);
      assert.throws(() => decode(bad), SyntaxError, bad);
      assert.throws(() => rulesFor(bad), SyntaxError, bad);
    }
  });

  it("rejects depth beyond 500 in inline text", () => {
    const deep = "a: " + "[".repeat(600) + "x" + "]".repeat(600);
    assert.throws(() => decode(deep), SyntaxError);
  });
});

const isoRows = (stamps: string[]) => stamps.map((at, i) => ({ id: i * 7 + 3, name: `n${(i * 13) % 17}`, at }));

describe("format 1.7 ISO packing", () => {
  const stamp = (i: number, tail: string) => `2026-0${1 + (i % 9)}-${String(10 + ((i * 7) % 18))}T${String(10 + (i % 13))}:${String(10 + ((i * 11) % 49))}:${String(10 + ((i * 5) % 49))}${tail}`;

  it("packs UTC millisecond timestamps into digit cells", () => {
    const rows = isoRows(Array.from({ length: 12 }, (_, i) => stamp(i, `.${String(100 + i * 37)}Z`)));
    const text = roundTrip(rows);
    assert.match(text, /at@2026-0#-##T##:##:##\.###Z/u);
    assert.match(rulesFor(text), /# in/u);
  });

  it("round-trips offsets, long fractions, date-only and absent cells", () => {
    const offsets = isoRows(Array.from({ length: 10 }, (_, i) => stamp(i, `.${String(123456 + i)}+05:30`)));
    assert.match(roundTrip(offsets), /@/u);
    const dates = isoRows(Array.from({ length: 10 }, (_, i) => `20${String(10 + i)}-0${1 + (i % 9)}-1${i % 10}`));
    roundTrip(dates);
    const sparse: JsonRoot = Array.from({ length: 10 }, (_, i) => i % 3 === 0 ? { id: i, n: `q${i}` } : { id: i, n: `q${i}`, at: stamp(i, "-08:00") });
    roundTrip(sparse);
  });

  it("rejects packed cells with the wrong digit count", () => {
    const rows = isoRows(Array.from({ length: 12 }, (_, i) => stamp(i, "Z")));
    const text = roundTrip(rows);
    const lines = text.split("\n");
    const row = lines[2] ?? "";
    const bad = [...lines.slice(0, 2), row.replace(/\t(\d+)$/u, "\t$10"), ...lines.slice(3)].join("\n");
    assert.notEqual(bad, text);
    assert.throws(() => decode(bad), SyntaxError);
  });
});

describe("format 1.7 dictionary", () => {
  const roots = ["packages/dashboard-widgets", "services/authentication-gateway", "libraries/observability-tracing"];
  const paths = Array.from({ length: 40 }, (_, i) => ({
    path: `${roots[i % 3] ?? ""}/src/${i % 2 ? "components" : "handlers"}/file${(i * 7) % 40}.ts`,
    owner: `${roots[(i + 1) % 3] ?? ""} maintainers`,
    size: (i * 131) % 977,
  }));

  it("substitutes repeated segments and escapes literal markers", () => {
    const text = roundTrip(paths);
    assert.ok(text.startsWith("@dict "), text.slice(0, 200));
    assert.match(rulesFor(text), /\^0/u);
    roundTrip([...paths, { path: "^0 and ^^ and @dict", owner: "x^y", size: 1 }]);
  });

  it("rejects invalid dictionary indices and unescaped markers", () => {
    const text = roundTrip(paths);
    assert.throws(() => decode(text.replace("^0", "^z")), SyntaxError);
    assert.throws(() => decode(text.replace("^0", "^")), SyntaxError);
    assert.throws(() => decode(text.replace("^0", "^0^")), SyntaxError);
  });
});

describe("format 1.7 defaults and rules", () => {
  it("keeps a minority default value explicit", () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `repo${(i * 7) % 20}x`, branch: i % 2 === 0 ? "main" : `b${i}` }));
    const text = roundTrip(rows);
    assert.doesNotMatch(text.split("\n")[1] ?? "", /branch=main/u);
  });

  it("uses dominant defaults and explains blank cells", () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ id: `u${(i * 7) % 20}k`, status: i % 7 === 0 ? `s${i}` : "active", note: i % 4 === 0 ? undefined : `n${i}` }))
      .map(row => JSON.parse(JSON.stringify(row)) as Record<string, string>);
    const text = roundTrip(rows);
    assert.match(text, /status=active/u);
    assert.match(rulesFor(text), /blank/iu);
  });

  it("explains dotted headers as nested fields", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: i * 3 + 1, user: { name: `u${(i * 5) % 7}`, age: 20 + ((i * 7) % 11) },
      at: `2026-0${1 + (i % 9)}-1${i % 10}T1${i % 10}:2${(i * 3) % 10}:3${(i * 7) % 10}Z` }));
    const text = roundTrip(rows);
    assert.match(text, /@/u);
    assert.match(rulesFor(text), /nested field b inside/u);
  });

  it("does not lose small configs to compact JSON on bytes", () => {
    const config = { environment: "staging", version: "1.5.4", database: { host: "db.internal", port: 5432, pool: { min: 2, max: 14 } }, flags: ["a", "b"] };
    const text = roundTrip(config);
    const cost = Buffer.byteLength(text) + Buffer.byteLength(rulesFor(text));
    assert.ok(cost < Buffer.byteLength(JSON.stringify(config)) + 40, `${cost}`);
  });
});

const cost17 = (text: string): number => estimateTokens(text) + estimateTokens(rulesFor(text));

describe("format 1.7 review regressions", () => {
  it("rejects dictionary terms longer than 256 code units before expanding", () => {
    const bad = `@dict ${JSON.stringify(["a".repeat(257)])}\nx: ^0`;
    assert.throws(() => decode(bad), /Invalid dictionary entry/u);
    assert.throws(() => rulesFor(bad), /Invalid dictionary entry/u);
  });

  it("keeps minority defaults out of child-table headers", () => {
    const orders = Array.from({ length: 4 }, (_, i) => ({
      order: `o${(i * 11) % 31}`,
      items: Array.from({ length: 5 }, (_, j) => ({
        index: i * 2 + j,
        fulfillment_method_for_current_order: (i + j) % 3 === 0 ? "main" : `u${i * 25 + j}`,
        customer_identifier_for_shipping: `b${(i * 15 + j * j) % 51}`,
      })),
    }));
    for (const value of [orders, { orders }] as JsonRoot[]) {
      const text = roundTrip(value);
      assert.doesNotMatch(text, /fulfillment_method_for_current_order=main|\tindex=4|^index=4/mu, text);
    }
  });

  it("does not spread child-table blocks into one call", () => {
    for (const file of ["dict", "encode", "inline", "iso", "rules"]) {
      const source = readFileSync(new URL(`../src/format17-${file}.ts`, import.meta.url), "utf8");
      assert.ok(!/\.push\(\.\.\./u.test(source), file);
    }
  });

  it("keeps a compact table when ISO shapes differ in fraction and offset", () => {
    const stamps = ["2026-03-05T12:34:56.123456789", "2026-01-15T12:34:56.987+05:30", "2026-06-21T12:34:56.345+05:30"];
    const rows = Array.from({ length: 18 }, (_, i) => ({ at: stamps[i % 3] ?? "", city: `c${(i * 3) % 23}` }));
    const text = roundTrip(rows);
    assert.match(text, /^(?:@dict .*\n)?\[18\]\n/u, text);
    assert.ok(cost17(text) <= 261, `${cost17(text)}`);
  });

  it("does not call inline-framed or mixed nested table cells JSON", () => {
    const pureInline = Array.from({ length: 45 }, (_, i) => ({
      salary: 1800 + ((i * 73) % 109),
      meta: i % 2 ? [true, `f${i}`, `b${i}`, `z${i}`] : [`a${i}`, `d${i}`, `g${i}`, `h${i}`],
      where: i % 3 ? "us" : "uk",
    }));
    const pureText = roundTrip(pureInline);
    const pureRules = rulesFor(pureText);
    assert.ok(pureText.includes("[a0,d0,g0,h0]") || pureText.includes("@dict"), pureText);
    assert.doesNotMatch(pureRules, /Nested cells use JSON/u, pureRules);
    assert.match(pureRules, /true, false, null and numbers/u, pureRules);

    const mixed = {
      rows: Array.from({ length: 45 }, (_, i) => ({
        index: i,
        a: [i, i * i, true],
        b: [`a${i}`, `b${i}`, `c${i}`, `d${i}`],
      })),
    };
    const mixedText = roundTrip(mixed);
    const mixedRules = rulesFor(mixedText);
    assert.ok(mixedText.includes("[0,0,true]") && mixedText.includes("[a0,b0,c0,d0]"), mixedText);
    assert.doesNotMatch(mixedRules, /Nested cells use JSON/u, mixedRules);
    assert.match(mixedRules, /true, false, null and numbers/u, mixedRules);
  });

  it("prices candidates with the rules rulesFor returns", () => {
    const rows = [
      { user: { name: "u0" }, city: "c0" },
      { user: { name: "u1" }, city: "c1" },
    ];
    const text = roundTrip(rows);
    const inline = inlineText(rows);
    const inlineCost = estimateTokens(inline) + estimateTokens(rules17(new Set(["inline"])));
    const oldTableCost = estimateTokens(text) + estimateTokens(rules17(new Set(["table", "nested"])));
    assert.match(text, /^\[2\]\nuser\.name\tcity\n/u, text);
    assert.ok(cost17(text) < inlineCost, `${cost17(text)} >= ${inlineCost}\n${text}`);
    assert.ok(oldTableCost > inlineCost, `${oldTableCost} <= ${inlineCost}`);
  });

  it("round-trips header-collision, quoted-child-key, and nullable-break edge cases in 1.6 and 1.7", () => {
    const cases: readonly [string, JsonRoot][] = [
      ["comma in sequence start", Array.from({ length: 30 }, (_, i) => ({ qty: (i * i) % 83, name: `item7,${i + 2}` }))],
      ["asterisk in template default", Array.from({ length: 30 }, (_, i) => ({ qty: (i * i) % 83, name: i % 3 ? "abc_a*b_end" : `abc_hello${i}_end` }))],
      ["leading equals in default", Array.from({ length: 30 }, (_, i) => ({ qty: (i * i) % 83, name: i % 3 ? "=paid" : `u${i}` }))],
      ["name=value final column default", Array.from({ length: 30 }, (_, i) => ({ qty: (i * i) % 83, name: i % 3 ? "value" : `u${i}` }))],
      ["quoted equals child header", Array.from({ length: 2 }, (_, i) => ({
        "a=b": i * i,
        items: Array.from({ length: 6 }, (_, j) => ({ label: "holding", amount: (i + j * j) % 19 })),
        ...(i ? { type: 1 } : {}),
      }))],
      ["nullable nested with sparse break candidate", {
        1: Array.from({ length: 6 }, (_, i) => ({ "k~": `https://x.io/item/${14 + i * 7}/view` })),
        id: [
          { tags: { x: 0, y: null } },
          { "x=y": 0, tags: { x: 0, y: 0 } },
          { "x=y": 0, tags: null },
          { b: [] },
        ],
      }],
    ];
    for (const [label, input] of cases) {
      for (const format of ["1.6", "1.7"] as const) {
        const text = encode(input, { format });
        assert.equal(JSON.stringify(decode(text)), JSON.stringify(input), `${label} (${format}): ${text}`);
        rulesFor(text);
      }
    }
  });
});
