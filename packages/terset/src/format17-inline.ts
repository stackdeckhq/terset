import { bare, DEPTH_ERROR, MAX_JSON_DEPTH, type RuleFeature } from "./cell-syntax.ts";
import { quotedEnd, set } from "./entry-syntax.ts";
import type { JsonObject, JsonValue } from "./terset.ts";

// Format 1.7 inline framing: {key:value,...} and [a,b,...] with unquoted words.
// A word stops at , : { } [ ] or a quote. Numbers, true, false and null keep
// their JSON types. Any text that could read as one of those stays quoted.
const STOP = /[,:{}[\]"\\]/u;
const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/u;

function writeInline(value: JsonValue, state: { bareWords: boolean }): string {
  if (typeof value === "string") {
    if (value !== "" && bare(value) && !STOP.test(value)) {
      state.bareWords = true;
      return value;
    }
    return JSON.stringify(value);
  }
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(item => writeInline(item, state)).join(",") + "]";
  return "{" + Object.entries(value).map(([key, child]) => writeInline(key, state) + ":" + writeInline(child, state)).join(",") + "}";
}

/** Write a JSON value with inline framing and report whether any bare word was written. */
export function inlineTextWithFlag(value: JsonValue): { text: string; bareWords: boolean } {
  const state = { bareWords: false };
  return { text: writeInline(value, state), bareWords: state.bareWords };
}

/** Write a JSON value with inline framing. Strings that need quotes keep JSON quotes. */
export function inlineText(value: JsonValue): string {
  return inlineTextWithFlag(value).text;
}

/** Rewrite a compact JSON object or array as inline framing and report bare words. */
export function inlineFromJsonWithFlag(json: string): { text: string; bareWords: boolean } {
  return inlineTextWithFlag(JSON.parse(json) as JsonValue);
}

/** Rewrite a compact JSON object or array as inline framing. */
export function inlineFromJson(json: string): string {
  return inlineFromJsonWithFlag(json).text;
}

class InlineReader {
  index = 0;
  bareWords = false;
  readonly text: string;
  constructor(text: string) {
    this.text = text;
  }

  fail(): never {
    throw new SyntaxError("Invalid inline value.");
  }

  value(depth: number): JsonValue {
    if (depth > MAX_JSON_DEPTH) throw new SyntaxError(DEPTH_ERROR);
    const ch = this.text[this.index];
    if (ch === "{") return this.object(depth);
    if (ch === "[") return this.array(depth);
    if (ch === '"') return this.quoted();
    return this.scalar();
  }

  quoted(): string {
    const end = quotedEnd(this.text, this.index);
    if (end < 0) this.fail();
    const parsed: unknown = JSON.parse(this.text.slice(this.index, end));
    if (typeof parsed !== "string") this.fail();
    this.index = end;
    return parsed;
  }

  token(): string {
    const start = this.index;
    while (this.index < this.text.length && !STOP.test(this.text[this.index] ?? "")) this.index++;
    const token = this.text.slice(start, this.index);
    if (!token) this.fail();
    return token;
  }

  scalar(): JsonValue {
    const token = this.token();
    if (token === "true") return true;
    if (token === "false") return false;
    if (token === "null") return null;
    if (JSON_NUMBER.test(token)) return Number(token);
    if (!bare(token)) this.fail();
    this.bareWords = true;
    return token;
  }

  key(): string {
    if (this.text[this.index] === '"') return this.quoted();
    const token = this.token();
    if (!bare(token)) this.fail();
    this.bareWords = true;
    return token;
  }

  expect(ch: string): void {
    if (this.text[this.index] !== ch) this.fail();
    this.index++;
  }

  object(depth: number): JsonObject {
    this.expect("{");
    const result: JsonObject = {};
    if (this.text[this.index] === "}") {
      this.index++;
      return result;
    }
    for (;;) {
      const key = this.key();
      this.expect(":");
      set(result, key, this.value(depth + 1));
      if (this.text[this.index] === "}") {
        this.index++;
        return result;
      }
      this.expect(",");
    }
  }

  array(depth: number): JsonValue[] {
    this.expect("[");
    const result: JsonValue[] = [];
    if (this.text[this.index] === "]") {
      this.index++;
      return result;
    }
    for (;;) {
      result.push(this.value(depth + 1));
      if (this.text[this.index] === "]") {
        this.index++;
        return result;
      }
      this.expect(",");
    }
  }
}

/** Read an inline object or array. Plain compact JSON reads the same way. */
export function readInline(text: string, depth: number, features?: Set<RuleFeature>): JsonValue {
  const reader = new InlineReader(text);
  const value = reader.value(depth);
  if (reader.index !== text.length) reader.fail();
  if (reader.bareWords) features?.add("inline");
  return value;
}
