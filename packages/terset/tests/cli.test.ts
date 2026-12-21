import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { accessSync, constants, copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import pkg from '../package.json' with { type: 'json' };
import { encode, rulesFor, staticRules } from '../src/index.ts';
import type { JsonRoot } from '../src/index.ts';

const root = mkdtempSync(join(tmpdir(), 'terset-cli-'));
after(() => { rmSync(root, { recursive: true, force: true }); });
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', 'tsconfig.build.json', '--outDir', join(root, 'dist')]);
execFileSync(process.execPath, [tsc, '-p', 'tsconfig.cli.json', '--outDir', join(root, 'dist')]);
copyFileSync('package.json', join(root, 'package.json'));
const cli = join(root, 'dist/cli.js');

function run(args: string[], input = '', status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, input, encoding: 'utf8' });
  assert.equal(result.status, status, result.stderr);
  if (status === 0) assert.equal(result.stderr, '');
  else {
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^[^\r\n]+\n$/u);
  }
  return result.stdout;
}

test('preserves absent final cells through stdin in both directions', () => {
  for (const [json, text] of [
    ['[{"a":1},{}]', '[2]\na\n1\n'],
    ['[{"a":1,"b":2},{"a":2}]', '[2]\na\tb\n1\t2\n2\t'],
  ] as const) {
    const output = run([], json);
    assert.equal(output, text);
    assert.equal(run(['-d', '-'], output), json);
  }
});

test('waits for the upstream command to finish writing the pipe', async () => {
  const child = spawn(process.execPath, [cli]);
  const closed = once(child, 'close');
  let output = '';
  let errors = '';
  child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk: Buffer) => { errors += chunk.toString(); });
  child.stdin.write('[');
  const timer = setTimeout(() => child.stdin.end(']'), 300);
  await closed;
  clearTimeout(timer);
  assert.equal(child.exitCode, 0, errors);
  assert.equal(output, '[]');
});

test('reads files, accepts -- and adds only nonempty rules', () => {
  for (const data of [[], [{ a: 1 }, {}]]) {
    const text = encode(data);
    const rules = rulesFor(text);
    const json = JSON.stringify(data);
    writeFileSync(join(root, '-records'), json);
    assert.equal(run(['--rules', '--', '-records']), rules ? `${rules}\n${text}` : text);
    assert.equal(run(['-'], json), text);
    writeFileSync(join(root, 'records'), text);
    assert.equal(run(['--decode', '--pretty', 'records']), JSON.stringify(data, null, 2));
  }
});

test('reports help and the package version without reading data', () => {
  for (const flag of ['-h', '--help']) assert.match(run([flag]), /npx @stackdeck\/terset/u);
  for (const flag of ['-v', '--version']) assert.equal(run([flag]), `${pkg.version}\n`);
});

test('distinguishes usage errors from data and file errors', () => {
  for (const args of [['--unknown'], ['a', 'b'], ['--pretty'], ['--rules', '-d']]) run(args, '{}', 2);
  for (const json of ['{', '[-0]', '[1e999]', '[9007199254740993]', '{"id":-9007199254740993}']) run([], json, 1);
  run(['missing'], '', 1);
  run(['-d'], '[2]\na\n1', 1);
});

test('refuses JSON whose numbers or keys would change before encoding', () => {
  const refused = (json: string, message: RegExp) => {
    const result = spawnSync(process.execPath, [cli], { cwd: root, input: json, encoding: 'utf8' });
    assert.equal(result.status, 1, `${json} should be refused`);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^terset: [^\r\n]+\n$/u);
    assert.match(result.stderr, message);
  };
  // An exponent or a fraction no longer hides a value JavaScript cannot hold.
  refused('{"id":9007199254740993e0}', /9007199254740993e0 would become 9007199254740992/u);
  refused('[9007199254740993.0]', /would become 9007199254740992/u);
  refused('[0.10000000000000000001]', /would become 0\.1\b/u);
  refused('[1e-400]', /1e-400 would become 0\b/u);
  refused('[0.1000000000000000055511151231257827021181583404541015625]', /would print as 0\.1\b/u);
  // JSON.parse keeps only the last value of a repeated key, so the pasted text and the output differ.
  refused('{"a":1,"a":2}', /repeated key "a"/u);
  refused('[{"x":{"k":1,"\\u006b":1}}]', /repeated key "k"/u);
  refused('{"a":1,\n"b":2,\n"b":3}', /Line 3/u);

  // Forms that only print differently keep their value, and the same key may appear in separate objects.
  for (const json of ['[1.50,1e2,0.1,-0.5e-3,1E+2,5e-324]', '[{"a":1},{"a":2}]', '{"a":{"a":1},"b":"\\"a\\""}', '[9007199254740991]']) {
    assert.equal(run([], json), encode(JSON.parse(json) as JsonRoot));
  }
});

test('strips UTF-8 BOM on JSON input, preserves quoted large IDs and hints common decode mistakes', () => {
  const bomInput = '\uFEFF[{"id":"9007199254740993"}]';
  const encoded = run([], bomInput);
  assert.equal(run(['-d'], encoded), '[{"id":"9007199254740993"}]');

  const withRules = run(['--rules'], '[{"a":1,"b":2},{"a":2,"b":3}]');
  const rulesErr = spawnSync(process.execPath, [cli, '-d'], { cwd: root, input: withRules, encoding: 'utf8' });
  assert.equal(rulesErr.status, 1);
  assert.equal(rulesErr.stdout, '');
  assert.match(rulesErr.stderr, /omit --rules/u);

  const jsonErr = spawnSync(process.execPath, [cli, '-d'], {
    cwd: root,
    input: '[{"a":1,"b":2},{"a":2,"b":3}]',
    encoding: 'utf8',
  });
  assert.equal(jsonErr.status, 1);
  assert.equal(jsonErr.stdout, '');
  assert.match(jsonErr.stderr, /omit -d/u);
});

test('exits cleanly on broken stdout pipe (EPIPE)', async () => {
  const big = JSON.stringify(Array.from({ length: 12000 }, (_, i) => ({ id: `item-${String(i)}`, label: 'x'.repeat(120) })));
  const child = spawn(process.execPath, [cli]);
  const closed = once(child, 'close');
  let errors = '';
  child.stderr.on('data', (chunk: Buffer) => { errors += chunk.toString(); });
  child.stdout.once('data', () => { child.stdout.destroy(); });
  child.stdin.end(big);
  await closed;
  assert.equal(child.exitCode, 0, errors);
  assert.equal(errors, '');
});

test('the installed tarball exposes the executable and the ESM library', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'terset-installed-'));
  t.after(() => { rmSync(cwd, { recursive: true, force: true }); });
  execFileSync('pnpm', ['pack'], { cwd: root });
  const archive = readdirSync(root).find((name) => name.endsWith('.tgz'));
  assert.ok(archive);
  execFileSync('npm', ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(root, archive)], {
    cwd, env: { PATH: process.env.PATH, HOME: cwd },
  });
  const bin = join(cwd, 'node_modules/.bin/terset');
  accessSync(bin, constants.X_OK);
  assert.equal(readFileSync(bin, 'utf8').split('\n')[0], '#!/usr/bin/env node');
  const opts = { cwd, encoding: 'utf8' } as const;
  assert.equal(execFileSync(bin, ['--version'], opts), `${pkg.version}\n`);
  assert.equal(execFileSync(bin, ['--static-rules', '--profile', 'readable'], opts), staticRules({ profile: 'readable' }) + '\n');
  const input = '[{"a":1},{}]';
  const text = execFileSync(bin, [], { ...opts, input });
  assert.equal(execFileSync(bin, ['-d'], { ...opts, input: text }), input);
  const script = `import { encode } from '${pkg.name}'; process.stdout.write(encode(${input}));`;
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script], opts), text);
});

test('selects profiles and formats for encoding and cached prompts', () => {
  const data = Array.from({ length: 30 }, (_, i) => ({ serial: i, city: 'Madrid' }));
  const input = JSON.stringify(data);
  const text = encode(data, { profile: 'readable' });
  assert.notEqual(text, encode(data));
  assert.equal(run(['--profile', 'readable'], input), text);
  assert.equal(run(['--format', '1.5', '--rules'], input), rulesFor(text) + '\n' + text);
  assert.equal(run(['--profile', 'compact'], input), encode(data));
  assert.equal(run(['--static-rules'], 'invalid'), staticRules() + '\n');
  assert.equal(run(['--static-rules', '--profile', 'readable']), staticRules({ profile: 'readable' }) + '\n');
  assert.equal(run(['--static-rules', '--format', '1.6']), staticRules({ format: '1.6' }) + '\n');
  for (const flag of ['--profile', '--format', '--static-rules']) assert.ok(run(['--help']).includes(flag));
});

test('reports invalid prompt and encoding flags as usage errors', () => {
  for (const args of [
    ['--format', '1.5', '--profile', 'compact'], ['--profile', 'bad'], ['--format', '1.8'],
    ['--profile', 'compact', '-d'], ['--format', '1.5', '--decode'], ['--profile'], ['--format'],
    ...['-d', '--rules', '--pretty', 'input.json', '-'].map(arg => ['--static-rules', arg]),
  ]) run(args, '', 2);
});
