// Terset with the AI SDK, LangChain JS and Python, the MCP TypeScript SDK and FastMCP Python.
// Each chat recipe takes a chat model the reader already set up, so no recipe names a model or a
// provider. scripts/recipes.test.ts runs every snippet against a stand-in framework and checks
// the Terset round trip, and type checks each one with strict TypeScript or strict mypy.
import type { DocLang } from './docs.ts';
import { PACKAGE_NAME, PYPI_NAME } from './site.ts';

export type RecipeId = 'ai-sdk' | 'langchain-js' | 'langchain-python' | 'mcp-sdk-js' | 'fastmcp-python';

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
export const RECIPES_LEAD = 'Send JSON records to a model with the AI SDK or LangChain, or return them from a tool with the MCP TypeScript SDK or FastMCP. Put the Terset rules line right before the data.';

/** The system message for a prompt that holds Terset data, as in the quick start. */
const READER_SYSTEM = 'You read Terset data.';

/** How every recipe is built, before the code. */
export const RECIPES_STEPS: readonly string[] = [
  'Each chat recipe has two functions. `ask` sends records with a question. `extract` has the model write records and reads them back.',
  'The MCP TypeScript SDK and FastMCP tools return Terset text by default. Callers can request JSON instead.',
  '`model` is the chat model you already set up with the framework, from any provider it supports.',
  '`encode` turns the records into Terset text. Its rules line, from `rulesFor` (`rules_for` in Python), goes in the same message right before the data, after the question.',
  'For records the model writes, `writePrompt` (`write_prompt`) is the system message and `readRows` (`read_rows`) turns the answer into JSON objects. It covers flat records and one level of nested objects. Ask for JSON for any other answer.',
];

/** What the test proves, in one line under the recipes. */
export const RECIPES_TESTED = 'Our tests run each recipe with a stand-in framework and model, so the Terset calls and the round trip are checked on every build. The framework calls follow the docs linked under each recipe.';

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
    about: 'Pass `createServer` to `serveStdio(createServer)` or `createMcpHandler(createServer)`. The tool looks up stock by warehouse and returns one text block. Omitting `structuredContent` keeps clients from sending a second copy of the records to the model.',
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
      format: z.enum(["terset", "json"]).default("terset"),
    }),
  }, async ({ warehouse, format }) => {
    const rows = stock.get(warehouse) ?? [];
    const text = format === "json" ? JSON.stringify(rows) : encode(rows);
    const rules = format === "json" ? "" : rulesFor(text);
    return { content: [{ type: "text", text: rules ? rules + "\\n" + text : text }] };
  });

  return server;
}`,
    docs: [{ label: 'MCP TypeScript SDK', href: 'https://ts.sdk.modelcontextprotocol.io/v2/servers/tools.html' }],
  },
  {
    id: 'fastmcp-python',
    title: 'FastMCP Python',
    lang: 'py',
    filename: 'terset_fastmcp.py',
    install: `pip install fastmcp ${PYPI_NAME}`,
    about: 'An `@mcp.tool` that returns Terset text with the rules line first. Return plain text for token savings; returning a Pydantic model also emits JSON `structuredContent`, which clients may forward to the model.',
    code: `from __future__ import annotations

from typing import Literal
from fastmcp import FastMCP
from ${PYPI_NAME} import JsonInputRoot, encode, rules_for

mcp = FastMCP("records")


def format_tool_output(
    data: JsonInputRoot,
    fmt: Literal["json", "terset"] = "terset",
) -> JsonInputRoot | str:
    """Return JSON for structured callers, or Terset text for LLM context."""
    if fmt == "json":
        return data
    text = encode(data)
    return f"{rules_for(text)}\\n{text}"


@mcp.tool()
def get_records(
    records: JsonInputRoot,
    fmt: Literal["json", "terset"] = "terset",
) -> JsonInputRoot | str:
    """Return records as Terset text by default, or raw JSON when requested."""
    return format_tool_output(records, fmt)`,
    docs: [{ label: 'FastMCP tools', href: 'https://gofastmcp.com/servers/tools' }],
  },
];
