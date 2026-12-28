// Terset with the AI SDK, LangChain JS and Python, the TypeScript and Go MCP SDKs, and FastMCP Python.
// Each chat recipe takes a chat model the reader already set up, so no recipe names a model or a
// provider. scripts/recipes.test.ts runs every snippet against a stand-in framework and checks
// the Terset round trip, with TypeScript, mypy and the Go compiler where available.
import type { DocLang } from './docs.ts';
import { GO_MODULE_PATH, PACKAGE_NAME, PYPI_NAME } from './site.ts';

export type RecipeId = 'ai-sdk' | 'langchain-js' | 'langchain-python' | 'mcp-client-js' | 'mcp-sdk-js' | 'mcp-sdk-go' | 'fastmcp-python';

export interface RecipeDoc {
  readonly label: string;
  readonly href: string;
}

export interface Recipe {
  /** The section id, so a recipe has its own link. */
  readonly id: RecipeId;
  readonly title: string;
  readonly lang: DocLang;
  /** The file name above the code, and the file the test writes it to. */
  readonly filename: string;
  readonly install: string;
  readonly about: string;
  readonly code: string;
  /** The framework docs the call shape follows. */
  readonly docs: readonly RecipeDoc[];
}

export const RECIPES_TITLE = 'Recipes for LLM frameworks';
export const RECIPES_KICKER = 'Recipes';
export const RECIPES_LEAD = 'Send JSON records to a model with the AI SDK or LangChain, or return them from a tool with the MCP SDKs for TypeScript and Go or with FastMCP. Send fitted rules with each result or cache the rules once in your own client.';

/** The system message for a prompt that holds Terset data, as in the quick start. */
const READER_SYSTEM = 'You read Terset data.';

/** How every recipe is built, before the code. */
export const RECIPES_STEPS: readonly string[] = [
  'Each chat recipe has two functions. `ask` sends records with a question. `extract` has the model write records and reads them back.',
  'For third-party hosts, the Go, TypeScript and Python MCP server examples return inventory with fitted rules. The client and server example caches `staticRules()` once, decodes stock locally and checks the model’s reservation against the original IDs.',
  '`model` is the chat model you already set up with the framework, from any provider it supports.',
  '`encode` (or `Marshal` in the Go recipe) turns records into Terset text. For uncached prompts the rules line, from `rulesFor` (`rules_for` in Python, `RulesFor` in Go), goes in the same message right before the data, after the question.',
  'For records the model writes, `writePrompt` (`write_prompt`) is the system message and `readRows` (`read_rows`) turns the answer into JSON objects. It covers flat records and one level of nested objects. Ask for JSON for any other answer.',
];

/** What the test proves, in one line under the recipes. */
export const RECIPES_TESTED = 'Our tests run each recipe with a stand-in framework and scripted answers, so the Terset calls and the round trip stay checked. The framework calls follow the docs linked under each recipe.';

export const RECIPES: readonly Recipe[] = [
  {
    id: 'ai-sdk',
    title: 'AI SDK',
    lang: 'js',
    filename: 'terset-ai-sdk.mjs',
    install: `npm install ai ${PACKAGE_NAME}`,
    about: '`generateText` with the system text in `instructions` and the question, rules line and data in `prompt`. Add the provider package for your model as usual.',
    code: `import { generateText } from "ai";
import { encode, readRows, rulesFor, writePrompt } from "${PACKAGE_NAME}";

/**
 * Ask a question about JSON records.
 * @param {import("ai").LanguageModel} model
 * @param {string} question
 * @param {import("${PACKAGE_NAME}").JsonRoot} data
 */
export async function ask(model, question, data) {
  const text = encode(data);
  const result = await generateText({
    model,
    instructions: "${READER_SYSTEM}",
    // The rules line goes right before the data.
    prompt: \`\${question}\\n\\n\${rulesFor(text)}\\n\${text}\`,
  });
  return result.text;
}

/** @type {import("${PACKAGE_NAME}").WriteColumn[]} */
const columns = [
  { path: "sku", type: "string" },
  { path: "qty", type: "number" },
];

/**
 * Have the model write records, then read them back as JSON.
 * @param {import("ai").LanguageModel} model
 * @param {string} source
 */
export async function extract(model, source) {
  const result = await generateText({
    model,
    instructions: writePrompt(columns),
    prompt: source,
  });
  return readRows(result.text, columns);
}`,
    docs: [
      { label: 'generateText reference', href: 'https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text' },
      { label: 'Prompts', href: 'https://ai-sdk.dev/docs/foundations/prompts' },
    ],
  },
  {
    id: 'langchain-js',
    title: 'LangChain JS',
    lang: 'js',
    filename: 'terset-langchain.mjs',
    install: `npm install langchain @langchain/core ${PACKAGE_NAME}`,
    about: '`model.invoke` with a system message and a user message, then the reply\'s `text`. `initChatModel` from `langchain` gives such a model.',
    code: `import { encode, readRows, rulesFor, writePrompt } from "${PACKAGE_NAME}";

/** @typedef {import("@langchain/core/language_models/chat_models").BaseChatModel} ChatModel */

/**
 * Ask a question about JSON records.
 * @param {ChatModel} model
 * @param {string} question
 * @param {import("${PACKAGE_NAME}").JsonRoot} data
 */
export async function ask(model, question, data) {
  const text = encode(data);
  const reply = await model.invoke([
    { role: "system", content: "${READER_SYSTEM}" },
    // The rules line goes right before the data.
    { role: "user", content: \`\${question}\\n\\n\${rulesFor(text)}\\n\${text}\` },
  ]);
  return reply.text;
}

/** @type {import("${PACKAGE_NAME}").WriteColumn[]} */
const columns = [
  { path: "sku", type: "string" },
  { path: "qty", type: "number" },
];

/**
 * Have the model write records, then read them back as JSON.
 * @param {ChatModel} model
 * @param {string} source
 */
export async function extract(model, source) {
  const reply = await model.invoke([
    { role: "system", content: writePrompt(columns) },
    { role: "user", content: source },
  ]);
  return readRows(reply.text, columns);
}`,
    docs: [{ label: 'Models', href: 'https://docs.langchain.com/oss/javascript/langchain/models' }],
  },
  {
    id: 'langchain-python',
    title: 'LangChain Python',
    lang: 'py',
    filename: 'terset_langchain.py',
    install: `pip install langchain ${PYPI_NAME}`,
    about: '`model.invoke` with a system message and a user message, then the reply\'s `text`. `init_chat_model` from `langchain.chat_models` gives such a model.',
    code: `from langchain_core.language_models import BaseChatModel
from ${PYPI_NAME} import JsonInputRoot, JsonObject, WriteColumn, encode, read_rows, rules_for, write_prompt


def ask(model: BaseChatModel, question: str, data: JsonInputRoot) -> str:
    """Ask a question about JSON records."""
    text = encode(data)
    reply = model.invoke([
        {"role": "system", "content": "${READER_SYSTEM}"},
        # The rules line goes right before the data.
        {"role": "user", "content": f"{question}\\n\\n{rules_for(text)}\\n{text}"},
    ])
    return reply.text


COLUMNS: list[WriteColumn] = [
    {"path": "sku", "type": "string"},
    {"path": "qty", "type": "number"},
]


def extract(model: BaseChatModel, source: str) -> list[JsonObject]:
    """Have the model write records, then read them back as JSON."""
    reply = model.invoke([
        {"role": "system", "content": write_prompt(COLUMNS)},
        {"role": "user", "content": source},
    ])
    return read_rows(reply.text, COLUMNS)`,
    docs: [{ label: 'Models', href: 'https://docs.langchain.com/oss/python/langchain/models' }],
  },
  {
    id: 'mcp-sdk-js',
    title: 'MCP TypeScript SDK',
    lang: 'js',
    filename: 'terset-mcp.mjs',
    install: `npm install @modelcontextprotocol/server zod ${PACKAGE_NAME}`,
    about: 'Pass `createServer` to `serveStdio(createServer)` or `createMcpHandler(createServer)`. The server returns inventory in one text block. Omitting `structuredContent` keeps clients from sending a second copy of the records to the model.',
    code: `import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { encode, rulesFor } from "${PACKAGE_NAME}";

/** @type {Map<string, { sku: string, qty: number }[]>} */
const stock = new Map([
  ["east", [{ sku: "A-100", qty: 2 }, { sku: "B-220", qty: 5 }]],
  ["west", [{ sku: "C-310", qty: 0 }]],
]);

export function createServer() {
  const server = new McpServer({ name: "stock", version: "1.0.0" });

  server.registerTool("inventory", {
    description: "List stock levels for a warehouse.",
    inputSchema: z.object({
      warehouse: z.string().describe("Warehouse name, such as east or west."),
    }),
  }, async ({ warehouse }) => {
    const rows = stock.get(warehouse) ?? [];
    const text = encode(rows);
    const rules = rulesFor(text);
    return { content: [{ type: "text", text: rules ? rules + "\\n" + text : text }] };
  });

  return server;
}`,
    docs: [{ label: 'MCP TypeScript SDK', href: 'https://ts.sdk.modelcontextprotocol.io/v2/servers/tools.html' }],
  },
  {
    id: 'mcp-sdk-go',
    title: 'MCP Go SDK',
    lang: 'go',
    filename: 'terset_mcp.go',
    install: `go get github.com/modelcontextprotocol/go-sdk ${GO_MODULE_PATH}`,
    about: 'Run `go run terset_mcp.go` inside a Go module. The Go MCP SDK requires Go 1.25+. Terset alone needs Go 1.22+. Returning nil for the typed output omits `structuredContent`, so the host gets only one copy of the records.',
    code: `package main

import (
    "context"
    "log"

    "github.com/modelcontextprotocol/go-sdk/mcp"
    terset "${GO_MODULE_PATH}"
)

type InventoryInput struct {
    Warehouse string \`json:"warehouse" jsonschema:"Warehouse name, such as east or west."\`
}

type Item struct {
    SKU string \`json:"sku"\`
    Qty int    \`json:"qty"\`
}

func main() {
    stock := map[string][]Item{
        "east": {{"A-100", 2}, {"B-220", 5}},
        "west": {{"C-310", 0}},
    }
    server := mcp.NewServer(&mcp.Implementation{Name: "stock", Version: "1.0.0"}, nil)
    mcp.AddTool(server, &mcp.Tool{
        Name: "inventory", Description: "List stock levels for a warehouse.",
    }, func(ctx context.Context, req *mcp.CallToolRequest, in InventoryInput) (*mcp.CallToolResult, any, error) {
        rows := stock[in.Warehouse]
        if rows == nil { rows = []Item{} }
        out, err := terset.Marshal(rows)
        if err != nil { return nil, nil, err }
        rules, err := terset.RulesFor(out)
        if err != nil { return nil, nil, err }
        if rules != "" { out = rules + "\\n" + out }
        return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: out}}}, nil, nil
    })
    if err := server.Run(context.Background(), &mcp.StdioTransport{}); err != nil {
        log.Fatal(err)
    }
}`,
    docs: [{ label: 'MCP Go SDK', href: 'https://pkg.go.dev/github.com/modelcontextprotocol/go-sdk/mcp' }],
  },
  {
    id: 'mcp-client-js',
    title: 'MCP client and server (cached rules)',
    lang: 'js',
    filename: 'terset-mcp-agent.mjs',
    install: `npm install @modelcontextprotocol/sdk@1 zod ${PACKAGE_NAME}`,
    about: 'Run this module in Node with a model adapter. Call `run("east", choose)` where `choose` sends the cached system prefix and one text block to your model with a reserve tool. Return its parsed tool call. Uses `@modelcontextprotocol/sdk@1` so the client, server and `InMemoryTransport` come from one package.',
    code: `import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { decode, encode, staticRules } from "${PACKAGE_NAME}";

const system = staticRules();
const reservation = { sku: z.string(), qty: z.number().int().positive() };

/** @param {string} text */
function block(text) {
  return { content: [{ type: /** @type {const} */ ("text"), text }] };
}

function createServer() {
  const stock = [{ sku: "0007", qty: 2 }, { sku: "B-220", qty: 5 }];
  const server = new McpServer({ name: "stock", version: "1" });
  server.registerTool("inventory", { inputSchema: { warehouse: z.string() } },
    async ({ warehouse }) => block(encode(warehouse === "east" ? stock : [])));
  server.registerTool("reserve", { inputSchema: reservation }, async ({ sku, qty }) => {
    const item = stock.find(row => row.sku === sku);
    if (!item || qty > item.qty) throw new Error("Unavailable SKU or quantity");
    item.qty -= qty;
    return block("Reserved " + qty + " of " + sku);
  });
  return server;
}

/** @param {Awaited<ReturnType<Client["callTool"]>>} result */
function onlyText(result) {
  const parts = result.content;
  if (result.isError || !Array.isArray(parts) || parts.length !== 1 ||
      parts[0]?.type !== "text" || typeof parts[0].text !== "string") {
    throw new Error("Expected one tool text block");
  }
  return /** @type {string} */ (parts[0].text);
}

/**
 * @param {string} warehouse
 * @param {(prompt: { system: string, text: string }) => Promise<unknown>} choose
 */
export async function run(warehouse, choose) {
  const server = createServer();
  const client = new Client({ name: "buyer", version: "1" });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(remote);
    await client.connect(local);
    const text = onlyText(await client.callTool({ name: "inventory", arguments: { warehouse } }));
    const rows = decode(text);
    if (!Array.isArray(rows)) throw new Error("Expected inventory rows");
    if (!rows.length) return { rows, receipt: null };

    const call = await choose({ system, text });
    if (!call || typeof call !== "object" || !("name" in call) || call.name !== "reserve" ||
        !("arguments" in call)) throw new Error("Expected reserve");
    const { sku, qty } = z.object(reservation).parse(call.arguments);
    if (!rows.some(row => row && typeof row === "object" && !Array.isArray(row) &&
        row.sku === sku && typeof row.qty === "number" && qty <= row.qty)) {
      throw new Error("Invalid reservation");
    }
    const result = await client.callTool({ name: "reserve", arguments: { sku, qty } });
    return { rows, receipt: onlyText(result) };
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}`,
    docs: [{ label: 'MCP TypeScript SDK', href: 'https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x' }],
  },
  {
    id: 'fastmcp-python',
    title: 'FastMCP Python',
    lang: 'py',
    filename: 'terset_fastmcp.py',
    install: `pip install fastmcp ${PYPI_NAME}`,
    about: 'The `inventory` tool returns stock as text and adds the rules line only when the data needs it.',
    code: `from fastmcp import FastMCP
from ${PYPI_NAME} import encode, rules_for

mcp = FastMCP("stock")
STOCK: dict[str, list[dict[str, str | int]]] = {
    "east": [{"sku": "A-100", "qty": 2}, {"sku": "B-220", "qty": 5}],
    "west": [{"sku": "C-310", "qty": 0}],
}


@mcp.tool()
def inventory(warehouse: str) -> str:
    """List stock levels for a warehouse."""
    rows = STOCK.get(warehouse, [])
    text = encode(rows)
    rules = rules_for(text)
    return f"{rules}\\n{text}" if rules else text`,
    docs: [{ label: 'FastMCP tools', href: 'https://gofastmcp.com/servers/tools' }],
  },
];
