#!/usr/bin/env node
/// <reference types="node" />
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
    process.stdout.write(JSON.stringify(decode(input), null, options.pretty ? 2 : undefined));
  } else {
    const text = encode(JSON.parse(input) as JsonRoot);
    const rules = options.rules && rulesFor(text);
    process.stdout.write(rules ? `${rules}\n${text}` : text);
  }
}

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
