#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { decode, encode, rulesFor, staticRules } from './index.js';
import { targetFormat } from './encode-options.js';
import type { EncodeOptions, JsonRoot } from './index.js';

const help = `Usage: npx @stackdeck/terset [options] [--] [file]
Encode JSON as Terset. Omit file or use - for stdin.
  --profile <compact|readable>  Choose an encoding profile
  --format <1.0..1.7>           Pin a format instead of a profile
  --static-rules Print reusable rules without reading input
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
      profile: { type: 'string' },
      format: { type: 'string' },
      'static-rules': { type: 'boolean' },
      rules: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (positionals.length > 1) throw new Error('Expected at most one input file');
  if (values.pretty && !values.decode) throw new Error('--pretty requires --decode');
  if (values.rules && values.decode) throw new Error('--rules cannot be used with --decode');
  const { profile, format } = values;
  if (values.decode && (profile !== undefined || format !== undefined)) {
    throw new Error('--profile and --format cannot be used with --decode');
  }
  if (values['static-rules'] && (values.decode || values.rules || values.pretty || positionals.length)) {
    throw new Error('--static-rules cannot be used with --decode, --rules, --pretty or a file');
  }
  const encoding = { profile, format } as EncodeOptions;
  targetFormat(encoding);
  return { ...values, encoding, file: positionals[0] };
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

function decodeHint(input: string): string | null {
  const newline = input.indexOf('\n');
  if (newline > 0) {
    const firstLine = input.slice(0, newline);
    const rest = input.slice(newline + 1);
    try {
      if (rulesFor(rest) === firstLine) return 'input starts with a rules line; omit --rules when encoding for decode';
    } catch {
      // Not a valid rules-prefixed payload; fall through to other hints.
    }
  }
  const trimmed = input.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(input);
      return 'input looks like JSON; omit -d to encode';
    } catch {
      // Not valid JSON; keep the original decoder message.
    }
  }
  return null;
}

function decodeInput(input: string): JsonRoot {
  try {
    return decode(input);
  } catch (error) {
    const hint = decodeHint(input);
    if (hint !== null) {
      const message = error instanceof Error ? error.message : String(error);
      throw new SyntaxError(`${message} (${hint})`, { cause: error });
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
  if (options['static-rules']) {
    process.stdout.write(staticRules(options.encoding) + '\n');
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
    const text = encode(data, options.encoding);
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
