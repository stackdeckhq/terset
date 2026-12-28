// Runs every /recipes snippet as written. The frameworks are stand-ins with the same call
// shape, and the model answers from a script, so the test checks the Terset half: the prompt
// holds the question, then the rules line, then data that decodes to the records, and the
// write-profile answer reads back as the expected JSON. Each snippet is also type checked.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, encode, rulesFor, staticRules, writePrompt } from '@stackdeck/terset';
import type { WriteColumn } from '@stackdeck/terset';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import npmPackage from '../../../packages/terset/package.json' with { type: 'json' };
import { RECIPES } from '../src/data/recipes.ts';
import type { Recipe, RecipeId } from '../src/data/recipes.ts';
import { COMPARE_EXAMPLE } from '../src/data/samples.ts';
import { GO_MCP_STUB } from './go-recipe-stub.ts';
import { GO_MODULE_PATH } from '../src/data/site.ts';
import { GO_API, GO_QUICK_START, GO_WRITE_SAMPLE } from '../src/data/docs-go.ts';
import { buildTerset } from './measure-bundle-sizes.ts';

const ROOT = mkdtempSync(join(tmpdir(), 'terset-recipes-'));
const STUBS_PY = join(ROOT, 'py-stubs');
const TSC = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const PY_SRC = fileURLToPath(new URL('../../../packages/terset-py/src', import.meta.url));
// Resolve the sibling of the main checkout even when the site runs in a worktree.
const commonDir = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim();
const goDir = resolve(process.env['TERSET_GO_DIR'] ?? join(commonDir, '../../terset-go'));
const go = spawnSync('go', ['version']);
const goMissing = !existsSync(join(goDir, 'go.mod')) || (go.error !== undefined && 'code' in go.error && go.error.code === 'ENOENT');
const mypy = spawnSync('mypy', ['--version']);
const mypyMissing = mypy.error !== undefined && 'code' in mypy.error && mypy.error.code === 'ENOENT';

const QUESTION = 'Which products are out of stock?';
const DATA_FILE = join(ROOT, 'data.json');
/** The columns every recipe's `extract` uses, and the scripted answer to them. */
const COLUMNS: readonly WriteColumn[] = [
  { path: 'sku', type: 'string' },
  { path: 'qty', type: 'number' },
];
const SOURCE = 'Two A-100 lamps and five B-220 chairs.';
const ROWS_ANSWER = 'A-100\t2\nB-220\t5\nEND_ROWS';
const ROWS = [{ sku: 'A-100', qty: 2 }, { sku: 'B-220', qty: 5 }];

/** What a runner prints: every message the stand-in model got, the `ask` answer and the rows. */
interface RunOutput {
  readonly calls: readonly { readonly system: string; readonly user: string }[];
  readonly answer: string;
  readonly rows: unknown;
}

function recipe(id: RecipeId): Recipe {
  const found = RECIPES.find((item) => item.id === id);
  if (found === undefined) throw new Error(`No recipe ${id}`);
  return found;
}

function write(path: string, text: string): void {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
}

// The scripted model: rows for a write-profile prompt, a fixed answer for anything else.
const ANSWER_JS = `const answerTo = (system) => system.startsWith("Write the records") ? ${JSON.stringify(ROWS_ANSWER)} : "C-310";`;

const AI_STUB = `export const calls = [];
${ANSWER_JS}
export async function generateText(options) {
  calls.push({ system: options.instructions, user: options.prompt });
  return { text: answerTo(options.instructions) };
}`;
const AI_TYPES = `export type LanguageModel = string | { readonly modelId: string };
export function generateText(options: { model: LanguageModel; instructions?: string; prompt: string }): Promise<{ readonly text: string }>;`;
const LANGCHAIN_TYPES = `export declare abstract class BaseChatModel {
  invoke(input: readonly { role: "system" | "user"; content: string }[]): Promise<{ readonly text: string }>;
}`;

function jsRunner(snippet: string, framework: 'ai' | 'langchain'): string {
  const model = framework === 'ai'
    ? 'const model = { modelId: "stand-in" };'
    : `${ANSWER_JS}
const calls = [];
const model = {
  async invoke(messages) {
    const [system, user] = messages.map((message) => message.content);
    calls.push({ system, user });
    return { text: answerTo(system) };
  },
};`;
  return `import { readFileSync } from "node:fs";
${framework === 'ai' ? 'import { calls } from "ai";' : ''}
import { ask, extract } from "./${snippet}";
${model}
const data = JSON.parse(readFileSync(${JSON.stringify(DATA_FILE)}, "utf8"));
const answer = await ask(model, ${JSON.stringify(QUESTION)}, data);
const rows = await extract(model, ${JSON.stringify(SOURCE)});
console.log(JSON.stringify({ calls, answer, rows }));`;
}

// Stand-in types for @modelcontextprotocol/server v2; --checkJs proves agreement with this stub.
const MCP_STUB = `export const tools = new Map();
export class McpServer {
  registerTool(name, { inputSchema }, handler) {
    tools.set(name, { fields: Object.keys(inputSchema.shape), lookup: input => handler(inputSchema.parse(input)) });
  }
}`;
const MCP_TYPES = `export class McpServer {
  constructor(info: { name: string; version: string });
  registerTool<T>(name: string, options: { description: string; inputSchema: { parse(input: unknown): T } },
    handler: (args: T) => Promise<{ content: { type: "text"; text: string }[] }> | { content: { type: "text"; text: string }[] }): void;
}`;
const ZOD_STUB = `export function number() {
  return { int() { return this; }, positive() { return this; }, parse(value) { return value; } };
}
export function string() {
  const schema = {
    describe: () => schema,
    parse: value => value,
  };
  return schema;
}
export function object(shape) {
  return {
    shape,
    parse: input => Object.fromEntries(
      Object.entries(shape).map(([key, field]) => [key, field.parse(input[key])]),
    ),
  };
}`;
const ZOD_TYPES = `interface Schema<T> { parse(input: unknown): T }
interface StringSchema extends Schema<string> { describe(text: string): StringSchema }
export function string(): StringSchema;
export function number(): { int(): { positive(): Schema<number> } };
export function object<T>(shape: { [K in keyof T]: Schema<T[K]> }): Schema<T>;`;

const PY_STUB = `class Reply:
    def __init__(self, text: str) -> None:
        self.text = text


class BaseChatModel:
    def invoke(self, input: list[dict[str, str]]) -> Reply:
        raise NotImplementedError`;

function pyRunner(module: string): string {
  return `import json
from langchain_core.language_models import BaseChatModel
from langchain_core.language_models import Reply
from ${module} import ask, extract

calls: list[dict[str, str]] = []


class StandIn(BaseChatModel):
    def invoke(self, input: list[dict[str, str]]) -> Reply:
        system, user = (message["content"] for message in input)
        calls.append({"system": system, "user": user})
        return Reply(${JSON.stringify(ROWS_ANSWER)} if system.startswith("Write the records") else "C-310")


with open(${JSON.stringify(DATA_FILE)}, encoding="utf-8") as file:
    data = json.load(file)
model = StandIn()
answer = ask(model, ${JSON.stringify(QUESTION)}, data)
rows = extract(model, ${JSON.stringify(SOURCE)})
print(json.dumps({"calls": calls, "answer": answer, "rows": rows}))`;
}

const FASTMCP_STUB = `from collections.abc import Callable
from typing import TypeVar

F = TypeVar("F", bound=Callable[..., object])


class FastMCP:
    def __init__(self, name: str) -> None:
        self.name = name
        self.tools: list[str] = []

    def tool(self) -> Callable[[F], F]:
        def decorator(fn: F) -> F:
            self.tools.append(getattr(fn, "__name__", ""))
            return fn
        return decorator`;

function pyFastMcpRunner(module: string): string {
  return `import json
from inspect import signature
from ${module} import inventory, mcp

print(json.dumps({"tools": mcp.tools, "fields": list(signature(inventory).parameters),
                  "terset": inventory("east"), "empty": inventory("unknown")}))`;
}

beforeAll(() => {
  const pkg = join(ROOT, 'node_modules', npmPackage.name);
  mkdirSync(pkg, { recursive: true });
  write(join(ROOT, 'package.json'), JSON.stringify({ type: 'module' }));
  write(join(pkg, 'package.json'), JSON.stringify({ type: npmPackage.type, exports: npmPackage.publishConfig.exports }));
  buildTerset(join(pkg, 'dist'));
  const mcpDir = join(ROOT, 'node_modules', '@modelcontextprotocol/server');
  write(join(mcpDir, 'package.json'), JSON.stringify({ type: 'module', main: './index.js', types: './index.d.ts' }));
  write(join(mcpDir, 'index.js'), MCP_STUB);
  write(join(mcpDir, 'index.d.ts'), MCP_TYPES);
  const sdk = join(ROOT, 'node_modules', '@modelcontextprotocol/sdk');
  write(join(sdk, 'package.json'), JSON.stringify({ type: 'module' }));
  write(join(sdk, 'inMemory.js'), `export class InMemoryTransport {
    static createLinkedPair() { const link = new Map(); return [link, link]; }
  }`);
  write(join(sdk, 'inMemory.d.ts'), 'export class InMemoryTransport { static createLinkedPair(): [unknown, unknown] }');
  write(join(sdk, 'server/mcp.js'), `export class McpServer {
    tools = new Map();
    registerTool(name, options, handler) { this.tools.set(name, handler); }
    async connect(link) { link.set("tools", this.tools); }
    async close() {}
  }`);
  write(join(sdk, 'server/mcp.d.ts'), `export class McpServer {
    constructor(info: { name: string; version: string });
    registerTool<T>(name: string, options: { inputSchema: { [K in keyof T]: { parse(input: unknown): T[K] } } },
      handler: (args: T) => Promise<{ content: { type: "text"; text: string }[] }>): void;
    connect(link: unknown): Promise<void>;
    close(): Promise<void>;
  }`);
  write(join(sdk, 'client/index.js'), `export const calls = [];
  export class Client {
    async connect(link) { this.tools = link.get("tools"); }
    async callTool(call) { calls.push(call); return this.tools.get(call.name)(call.arguments); }
    async close() {}
  }`);
  write(join(sdk, 'client/index.d.ts'), `export class Client {
    constructor(info: { name: string; version: string });
    connect(link: unknown): Promise<void>;
    callTool(call: { name: string; arguments: Record<string, unknown> }): Promise<{ content: unknown; isError?: boolean }>;
    close(): Promise<void>;
  }`);
  const zodDir = join(ROOT, 'node_modules', 'zod');
  write(join(zodDir, 'package.json'), JSON.stringify({
    type: 'module',
    exports: { '.': { types: './index.d.ts', default: './index.js' }, './v4': { types: './v4.d.ts', default: './v4.js' } },
  }));
  write(join(zodDir, 'v4.js'), ZOD_STUB);
  write(join(zodDir, 'v4.d.ts'), ZOD_TYPES);
  write(join(zodDir, 'index.js'), `export * as z from "./v4.js";`);
  write(join(zodDir, 'index.d.ts'), `export * as z from "./v4.js";`);
  const ai = join(ROOT, 'node_modules', 'ai');
  write(join(ai, 'package.json'), JSON.stringify({ type: 'module', exports: { '.': { types: './index.d.ts', default: './index.js' } } }));
  write(join(ai, 'index.js'), AI_STUB);
  write(join(ai, 'index.d.ts'), AI_TYPES);
  const core = join(ROOT, 'node_modules', '@langchain', 'core');
  write(join(core, 'package.json'), JSON.stringify({ type: 'module', exports: { './language_models/chat_models': { types: './chat_models.d.ts' } } }));
  write(join(core, 'chat_models.d.ts'), LANGCHAIN_TYPES);
  write(join(STUBS_PY, 'langchain_core', '__init__.py'), '');
  write(join(STUBS_PY, 'langchain_core', 'language_models', '__init__.py'), PY_STUB);
  write(join(STUBS_PY, 'fastmcp', '__init__.py'), FASTMCP_STUB);
  write(DATA_FILE, JSON.stringify(COMPARE_EXAMPLE));
  for (const item of RECIPES) write(join(ROOT, item.filename), item.code);
  write(join(ROOT, 'run-ai-sdk.mjs'), jsRunner(recipe('ai-sdk').filename, 'ai'));
  write(join(ROOT, 'run-langchain-js.mjs'), jsRunner(recipe('langchain-js').filename, 'langchain'));
  write(join(ROOT, 'run_langchain_python.py'), pyRunner(recipe('langchain-python').filename.replace(/\.py$/u, '')));
  write(join(ROOT, 'run_fastmcp_python.py'), pyFastMcpRunner(recipe('fastmcp-python').filename.replace(/\.py$/u, '')));
}, 20_000);

afterAll(() => {
  rmSync(ROOT, { recursive: true, force: true });
});

function parse(stdout: string): RunOutput {
  return JSON.parse(stdout) as RunOutput;
}

/** The Terset round trip every recipe must keep, whatever the framework. */
function expectRoundTrip(output: RunOutput): void {
  const text = encode(COMPARE_EXAMPLE);
  const [askCall, extractCall] = output.calls;
  expect(output.calls).toHaveLength(2);
  expect(askCall?.system).toBe('You read Terset data.');
  const before = `${QUESTION}\n\n${rulesFor(text)}\n`;
  expect(askCall?.user).toBe(`${before}${text}`);
  expect(decode((askCall?.user ?? '').slice(before.length))).toEqual(COMPARE_EXAMPLE);
  expect(output.answer).toBe('C-310');
  expect(extractCall).toEqual({ system: writePrompt(COLUMNS), user: SOURCE });
  expect(output.rows).toEqual(ROWS);
}

function runGo(file: string): string {
  const run = spawnSync('go', ['run', file], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, GOWORK: join(ROOT, 'go.work'), GOPROXY: 'off' } });
  expect(run.status, run.stderr).toBe(0);
  return run.stdout.trimEnd();
}

describe('recipes', () => {
  it('lists each recipe once, with a file name in its language', () => {
    expect(new Set(RECIPES.map((item) => item.id)).size).toBe(RECIPES.length);
    expect(recipe('mcp-sdk-go')).toMatchObject({
      lang: 'go', filename: 'terset_mcp.go', install: 'go get github.com/modelcontextprotocol/go-sdk github.com/stackdeckhq/terset-go',
    });
    for (const item of RECIPES) expect(item.filename).toMatch(item.lang === 'js' ? /\.mjs$/u : item.lang === 'go' ? /^[a-z_]+\.go$/u : /^[a-z_]+\.py$/u);
  });

  it('runs the AI SDK recipe and keeps the round trip', () => {
    const run = spawnSync(process.execPath, [join(ROOT, 'run-ai-sdk.mjs')], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    expectRoundTrip(parse(run.stdout));
  });

  it('runs the LangChain JS recipe and keeps the round trip', () => {
    const run = spawnSync(process.execPath, [join(ROOT, 'run-langchain-js.mjs')], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    expectRoundTrip(parse(run.stdout));
  });

  beforeAll(() => {
    if (goMissing) return;
    const sdk = 'github.com/modelcontextprotocol/go-sdk';
    write(join(ROOT, 'go.work'), `go 1.25.0\nuse (\n .\n ./sdk\n ${JSON.stringify(goDir)}\n)\n`);
    write(join(ROOT, 'go.mod'), 'module example.com/stock\ngo 1.25.0\n');
    write(join(ROOT, 'sdk/go.mod'), `module ${sdk}\ngo 1.25.0\n`);
    write(join(ROOT, 'sdk/mcp/mcp.go'), GO_MCP_STUB);
  });

  it.skipIf(goMissing)('runs the Go quick start and write profile against the local module', () => {
    for (const sample of [GO_QUICK_START, GO_WRITE_SAMPLE]) {
      write(join(ROOT, 'main.go'), sample.code);
      expect(runGo('main.go')).toBe(sample.output);
    }
  }, 60_000);

  it.skipIf(goMissing)('runs each Go API fragment inside main and checks its output', () => {
    const fragments = Object.values(GO_API).map(({ example }) => example).filter((sample) => sample !== GO_WRITE_SAMPLE);
    const body = fragments.map(({ code }) => `{\n${code}\n}`).join('\n');
    write(join(ROOT, 'api.go'), `package main\nimport ("fmt"; "log"; terset "${GO_MODULE_PATH}")\nfunc main() {\n${body}\n}`);
    expect(runGo('api.go')).toBe(fragments.map(({ output }) => output).join('\n'));
  }, 60_000);

  it.skipIf(goMissing)('returns one MCP Go text block with fitted rules and no structured copy', () => {
    const output = runGo(recipe('mcp-sdk-go').filename);
    expect(output.split('\n').map((line) => JSON.parse(line) as string)).toEqual([ROWS, [{ sku: 'C-310', qty: 0 }], []].map((rows) => {
      const text = encode(rows);
      return [rulesFor(text), text].filter(Boolean).join('\n');
    }));
  }, 60_000);

  it('registers the MCP inventory tool and returns one text block per lookup', () => {
    const runner = join(ROOT, 'run-mcp.mjs');
    write(runner, `import { createServer } from "./${recipe('mcp-sdk-js').filename}";
import { tools } from "@modelcontextprotocol/server";
createServer();
const { fields, lookup } = tools.get("inventory");
console.log(JSON.stringify({
  names: [...tools.keys()],
  fields,
  terset: await lookup({ warehouse: "east" }),
  empty: await lookup({ warehouse: "unknown" }),
}));`);
    const run = spawnSync(process.execPath, [runner], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    const output = JSON.parse(run.stdout) as { terset: { content: [{ text: string }] } };
    const text = encode(ROWS);
    const prefix = `${rulesFor(text)}\n`;
    expect(output).toEqual({
      names: ['inventory'],
      fields: ['warehouse'],
      terset: { content: [{ type: 'text', text: prefix + text }] },
      empty: { content: [{ type: 'text', text: '[]' }] },
    });
    expect(decode(output.terset.content[0].text.slice(prefix.length))).toEqual(ROWS);
  });

  it('caches one prompt, keeps exact IDs and blocks untrusted reservations', () => {
    const runner = join(ROOT, 'run-agent.mjs');
    write(runner, `import { run } from "./${recipe('mcp-client-js').filename}";
import { calls } from "@modelcontextprotocol/sdk/client/index.js";
import assert from "node:assert/strict";
const prompts = [];
const model = async prompt => {
  prompts.push(prompt);
  return { name: "reserve", arguments: { sku: "0007", qty: 1 } };
};
const result = await run("east", model);
const empty = await run("missing", model);
await assert.rejects(run("east", async () => ({
  name: "reserve", arguments: { sku: "7", qty: 1 }
})), /Invalid reservation/);
console.log(JSON.stringify({ prompts, calls, result, empty }));`);
    const run = spawnSync(process.execPath, [runner], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    const stock = [{ sku: '0007', qty: 2 }, { sku: 'B-220', qty: 5 }];
    expect(JSON.parse(run.stdout)).toEqual({
      prompts: [{ system: staticRules(), text: encode(stock) }],
      calls: [
        { name: 'inventory', arguments: { warehouse: 'east' } },
        { name: 'reserve', arguments: { sku: '0007', qty: 1 } },
        { name: 'inventory', arguments: { warehouse: 'missing' } },
        { name: 'inventory', arguments: { warehouse: 'east' } },
      ],
      result: { rows: stock, receipt: 'Reserved 1 of 0007' },
      empty: { rows: [], receipt: null },
    });
  });

  it('type checks the JavaScript recipes with strict TypeScript', { timeout: 30_000 }, () => {
    const files = RECIPES.filter((item) => item.lang === 'js').map((item) => join(ROOT, item.filename));
    const check = spawnSync(process.execPath, [
      TSC, '--strict', '--allowJs', '--checkJs', '--noEmit', '--module', 'NodeNext', '--target', 'ES2022', ...files,
    ], { encoding: 'utf8' });
    expect(check.status, check.stdout + check.stderr).toBe(0);
  });

  it('runs the LangChain Python recipe and keeps the round trip', () => {
    const run = spawnSync('python3', ['-B', join(ROOT, 'run_langchain_python.py')], {
      encoding: 'utf8',
      cwd: ROOT,
      env: { PATH: process.env.PATH ?? '', PYTHONPATH: [ROOT, PY_SRC, STUBS_PY].join(':') },
    });
    expect(run.status, run.stderr).toBe(0);
    expectRoundTrip(parse(run.stdout));
  });

  it('runs the FastMCP Python recipe and keeps the round trip', () => {
    const run = spawnSync('python3', ['-B', join(ROOT, 'run_fastmcp_python.py')], {
      encoding: 'utf8',
      cwd: ROOT,
      env: { PATH: process.env.PATH ?? '', PYTHONPATH: [ROOT, PY_SRC, STUBS_PY].join(':') },
    });
    expect(run.status, run.stderr).toBe(0);
    const output = JSON.parse(run.stdout) as { readonly terset: string };
    const text = encode(ROWS);
    const before = `${rulesFor(text)}\n`;
    expect(output).toEqual({ tools: ['inventory'], fields: ['warehouse'], terset: before + text, empty: '[]' });
    expect(decode(output.terset.slice(before.length))).toEqual(ROWS);
  });

  it.skipIf(!process.env.CI && mypyMissing)(
    'type checks the Python recipes with strict mypy',
    { timeout: 30_000 },
    () => {
      const files = RECIPES.filter((item) => item.lang === 'py').map((item) => join(ROOT, item.filename));
      const check = spawnSync('mypy', ['--strict', '--config-file=', '--cache-dir', join(ROOT, 'mypy-cache'), ...files], {
        encoding: 'utf8',
        env: { ...process.env, MYPYPATH: [PY_SRC, STUBS_PY].join(':') },
      });
      expect(check.error, 'mypy must be installed and available on PATH').toBeUndefined();
      expect(check.status, check.stdout + check.stderr).toBe(0);
    },
  );
});
