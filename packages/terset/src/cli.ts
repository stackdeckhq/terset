#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { decode, encode, rulesFor } from './index.js';
import type { JsonRoot } from './index.js';

const help = `Usage: npx @stackdeck/terset [options] [--] [file]
Encode JSON as Terset. Omit file or use - for stdin.
  --rules        Include reading rules when needed
  -d, --decode   Decode raw Terset as JSON
  --pretty       Indent decoded JSON by two spaces
  -h, --help     Show help
  -v, --version  Show version
`;

function argumentsForCli() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      decode: { type: 'boolean', short: 'd' },
      pretty: { type: 'boolean' },
      rules: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (positionals.length > 1) throw new Error('Expected at most one input file');
  if (values.pretty && !values.decode) throw new Error('--pretty requires --decode');
  if (values.rules && values.decode) throw new Error('--rules cannot be used with --decode');
  return { ...values, file: positionals[0] };
}

async function readInput(file: string | undefined): Promise<string> {
  if (file !== undefined && file !== '-') return readFileSync(file, 'utf8');
  // A pipe can pause between chunks. Wait for EOF even when stdin is nonblocking.
  let input = '';
  for await (const chunk of process.stdin.setEncoding('utf8') as AsyncIterable<string>) {
    input += chunk;
  }
  return input;
}

function assertSafeJsonIntegers(raw: string): void {
  const token = /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/gu;
  for (const match of raw.matchAll(token)) {
    const literal = match[0];
    if (literal.startsWith('"') || literal.includes('.') || literal.includes('e') || literal.includes('E')) continue;
    const value = Number(literal);
    if (!Number.isSafeInteger(value) || BigInt(literal).toString() !== String(value)) {
      throw new RangeError('Integer exceeds IEEE-754 safe range; quote large IDs as strings');
    }
  }
}

function decodeInput(input: string): JsonRoot {
  try {
    return decode(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const newline = input.indexOf('\n');
    if (newline > 0) {
      const firstLine = input.slice(0, newline);
      const rest = input.slice(newline + 1);
      try {
        if (rulesFor(rest) === firstLine) {
          throw new SyntaxError(`${message} (input starts with a rules line; omit --rules when encoding for decode)`);
        }
      } catch (hintError) {
        if (hintError instanceof SyntaxError && hintError.message.includes('omit --rules')) throw hintError;
      }
    }
    const trimmed = input.trimStart();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        JSON.parse(input);
        throw new SyntaxError(`${message} (input looks like JSON; omit -d to encode)`);
      } catch (hintError) {
        if (hintError instanceof SyntaxError && hintError.message.includes('omit -d')) throw hintError;
      }
    }
    throw error;
  }
}

async function main(options: ReturnType<typeof argumentsForCli>): Promise<void> {
  if (options.help) {
    process.stdout.write(help);
    return;
  }
  if (options.version) {
    const url = new URL('../package.json', import.meta.url);
    const pkg = JSON.parse(readFileSync(url, 'utf8')) as { version: string };
    process.stdout.write(`${pkg.version}\n`);
    return;
  }
  const { file } = options;
  if (file === undefined && process.stdin.isTTY) {
    process.stderr.write(help);
    process.exitCode = 2;
    return;
  }

  // A final tab or newline can represent an absent cell. Preserve both directions exactly.
  const input = await readInput(file);
  if (options.decode) {
    process.stdout.write(JSON.stringify(decodeInput(input), null, options.pretty ? 2 : undefined));
  } else {
    const raw = input.startsWith('\uFEFF') ? input.slice(1) : input;
    const data = JSON.parse(raw) as JsonRoot;
    assertSafeJsonIntegers(raw);
    const text = encode(data);
    const rules = options.rules && rulesFor(text);
    process.stdout.write(rules ? `${rules}\n${text}` : text);
  }
}

process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

let failureCode = 2;
try {
  const options = argumentsForCli();
  failureCode = 1;
  await main(options);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`terset: ${message.replace(/[\r\n]+/gu, ' ')}\n`);
  process.exitCode = failureCode;
}
