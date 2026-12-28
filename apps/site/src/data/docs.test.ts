// The docs source and the READMEs cannot drift apart. Every README block
// equals what docs-readme.ts renders, both package READMEs keep the same
// sections, and every example prints the output the docs show.
// Fix a failure with `pnpm docs:readme`, or by editing src/data/docs.ts.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInThisContext } from 'node:vm';
import { encode as tokenize } from 'gpt-tokenizer/encoding/o200k_base';
import { describe, expect, it } from 'vitest';
import { RULES, RULES_PLACEMENT, createLog, decode, encode, encodeWithRules, formatLogRow, readLog, readRows, rulesFor, staticRules, writePrompt } from '../lib/format.ts';
import type { JsonObject } from '../lib/format.ts';
import { parseMarkdown, withoutTitle } from '../lib/markdown.ts';
import { API, PUBLIC_EXPORTS, WRITE_PROFILE_URL, exampleFence } from './docs-api.ts';
import { CHEAT_SHEET, DOC_LANGS, DOCS_SECTIONS, ERROR_MESSAGES, EXPORTS_LINE, INSTALL, OFFICIAL_LINE, PACKAGE_README_HEADINGS, RULES_INTRO, WHEN_NOT, quickStartSteps } from './docs.ts';
import { WRITE_SAMPLE } from './docs-write.ts';
import { COUNTERS, counterLosses } from './numbers.ts';
import { SAMPLES } from './samples.ts';
import type { CodeSample } from './docs.ts';
import { ALL_README_FILES, ALL_README_IDS, README_FILES, README_IDS, expectedBlocks, h2Headings, readBlocks, sections } from './docs-readme.ts';
import { PACKAGE_VERSION, RAW_FILES } from './site.ts';
import { DEFAULT_FORMAT } from './versions.ts';

const ROOT = new URL('../../../../', import.meta.url);

function read(path: string): string {
  return readFileSync(new URL(path, ROOT), 'utf8');
}

/** The sections only the language notes may change. Every other section is the same text in both package READMEs. */
const PER_LANGUAGE = new Set(['Install', 'Use it', 'For agents']);

/** Built from parts so this file does not contain the phrase it bans. */
const STALE_PYPI = ['Coming', 'soon', 'on', 'PyPI'].join(' ');

/** The old advice to put the rules line in the system prompt. Built from parts for the same reason. */
const STALE_PLACEMENT = ['in', 'the', 'system', 'prompt', 'once'].join(' ');

describe('README blocks', () => {
  it('links to the converter at the top and under See it in every README', () => {
    for (const id of README_IDS) {
      const text = read(README_FILES[id]);
      const [top] = text.split('<!-- docs:pitch -->', 1);
      const seeIt = sections(text).get('See it');
      expect(top, README_FILES[id]).toContain('<a href="https://terset.dev/try">Try it with your JSON</a>');
      expect(seeIt, README_FILES[id]).toContain('[Try it with your JSON](https://terset.dev/try)');
    }
  });

  it.each(README_IDS)('shows the measured counts for both user examples in the %s README', (id) => {
    const section = readBlocks(read(README_FILES[id])).get('see-it') ?? '';
    const json = /```json\n([^\n]+)\n```/u.exec(section)?.[1];
    if (json === undefined) throw new Error(`${README_FILES[id]} is missing the example JSON`);
    const input = JSON.parse(json) as JsonObject & { users: JsonObject[] };
    expect(input.users).toHaveLength(4);
    const users = [...input.users, ...input.users, ...input.users.slice(0, 2)]
      .map((user, index) => ({ ...user, id: `u${String(index + 1)}` }));
    const measure = (value: JsonObject, compact: string) => {
      const data = encode(value);
      const prompt = [rulesFor(data), data].filter(Boolean).join('\n');
      const dataTokens = tokenize(data).length;
      const promptTokens = tokenize(prompt).length;
      const jsonTokens = tokenize(compact).length;
      return {
        dataTokens, promptTokens, jsonTokens,
        rows: [
          `| Terset data alone | ${String(Buffer.byteLength(data))} | ${String(dataTokens)} |`,
          `| Terset data plus rules | ${String(Buffer.byteLength(prompt))} | ${String(promptTokens)} |`,
          `| Compact JSON | ${String(Buffer.byteLength(compact))} | ${String(jsonTokens)} |`,
        ],
      };
    };
    const enlarged = { ...input, users };
    const four = measure(input, json);
    const ten = measure(enlarged, JSON.stringify(enlarged));
    const tables = section.split('\n\n').filter((paragraph) => paragraph.startsWith('| Format | Bytes | Tokens |'));
    expect(tables.map((table) => table.split('\n').slice(2))).toEqual([four.rows, ten.rows]);
    expect(four.dataTokens).toBeLessThan(four.jsonTokens);
    const fourSaving = four.jsonTokens - four.promptTokens;
    expect(fourSaving).toBeGreaterThan(0);
    expect(section).toContain(`With the rules included, four records use ${String(fourSaving)} fewer tokens in Terset.`);
    const saving = ten.jsonTokens - ten.promptTokens;
    expect(saving).toBeGreaterThan(0);
    expect(section).toContain(`Repeat the same record shapes to make 10 users, each with a unique ID. With the rules included, Terset uses ${String(saving)} fewer tokens.`);
  });
  for (const id of ALL_README_IDS) {
    it(`keeps every docs block in ${ALL_README_FILES[id]} equal to the source`, () => {
      const text = read(ALL_README_FILES[id]);
      const found = readBlocks(text);
      const expected = expectedBlocks(id, text);
      expect([...found.keys()].sort(), ALL_README_FILES[id]).toEqual(Object.keys(expected).sort());
      for (const [name, body] of Object.entries(expected)) {
        expect(found.get(name), `${ALL_README_FILES[id]} block "${name}" (run pnpm docs:readme)`).toBe(body);
      }
    });
  }

  it('puts install, the two calls and the agent files right under the pitch in every README', () => {
    const wanted: Readonly<Record<(typeof README_IDS)[number], readonly string[]>> = {
      root: ['npm install @stackdeck/terset', 'rulesFor(text)', 'pip install terset', 'rules_for(text)', 'cargo add terset', 'rules_for(&text)?', 'go get github.com/stackdeckhq/terset-go', 'terset.RulesFor(text)'],
      js: ['npm install @stackdeck/terset', 'rulesFor(text)'],
      py: ['pip install terset', 'rules_for(text)'],
    };
    for (const id of README_IDS) {
      const text = read(README_FILES[id]);
      const quick = readBlocks(text).get('quick') ?? '';
      for (const line of wanted[id]) expect(quick, README_FILES[id]).toContain(line);
      expect(quick, README_FILES[id]).toContain('(https://terset.dev/llms.txt)');
      expect(text.indexOf('<!-- docs:quick -->'), README_FILES[id]).toBeGreaterThan(text.indexOf('<!-- /docs:pitch -->'));
      expect(text.indexOf('<!-- docs:quick -->'), README_FILES[id]).toBeLessThan(text.indexOf('<!-- docs:contents -->'));
    }
    expect(readBlocks(read(README_FILES.js)).get('quick')).not.toContain('pip install');
    expect(readBlocks(read(README_FILES.py)).get('quick')).not.toContain('npm install');
  });

  it('lists every agent file in the For agents block of every README', () => {
    for (const id of README_IDS) {
      const block = readBlocks(read(README_FILES[id])).get('agents') ?? '';
      for (const file of RAW_FILES) expect(block, `${README_FILES[id]} ${file.path}`).toContain(`(https://terset.dev${file.path})`);
    }
  });

  // The Claude counts are on an older format, so every README shows the o200k_base counter only.
  it('puts the o200k_base losses line, and no Claude line, in the benchmark summary of every README', () => {
    if (COUNTERS === null) throw new Error('the committed counters should be ready');
    expect(COUNTERS.claude).toBeNull();
    for (const id of README_IDS) {
      const summary = expectedBlocks(id, read(README_FILES[id]))['bench-summary'] ?? '';
      expect(summary, README_FILES[id]).toContain(`- ${counterLosses(COUNTERS.o200k)}`);
      expect(summary, README_FILES[id]).not.toContain('Claude');
    }
  });

  it('counts only CSV that reads back to the same data in the compare block, as the benchmark does', () => {
    if (COUNTERS === null) throw new Error('the committed counters should be ready');
    const wins = COUNTERS.o200k.cases.filter((row) => row.csv !== null && row.csvExact === true && row.csv < row.terset).length;
    const line = `Where it reads back to the same data, it is smaller than Terset in ${String(wins)} of ${String(COUNTERS.o200k.cases.length)} cases on ${COUNTERS.o200k.name}.`;
    expect(line).toContain('in 0 of 11 cases on o200k_base');
    for (const id of README_IDS) expect(expectedBlocks(id, read(README_FILES[id])).compare, README_FILES[id]).toContain(line);
  });

  it('keeps every README free of duplicate headings and keeps the Rust README synced', () => {
    for (const id of ALL_README_IDS) {
      const file = ALL_README_FILES[id];
      const headings: string[] = [];
      let inFence = false;
      for (const line of read(file).split('\n')) {
        if (line.startsWith('```')) inFence = !inFence;
        else if (!inFence && /^#{1,4} /u.test(line)) headings.push(line.trim());
      }
      const duplicates = headings.filter((heading, index) => headings.indexOf(heading) !== index);
      expect(duplicates, `${file} duplicate headings`).toEqual([]);
    }
    const rust = read('packages/terset-rs/README.md');
    const [major, minor] = PACKAGE_VERSION.split('.');
    expect(rust).toContain(`terset = "${major ?? ''}.${minor ?? ''}"`);
    expect(rust).toContain(`Format ${DEFAULT_FORMAT}`);
    expect(rust).toContain('terset/SKILL.md');
    expect(rust).toContain('https://terset.dev/benchmark');
    expect(rust).toContain('Reasoning effort: Sol low, Helium low, Opus medium, Sonnet medium, Haiku medium, Terra low and Luna low.');
    expect(rust).toContain('Seven paired tests. None stays below 0.05 after Holm adjustment.');
    expect(rust).not.toContain('Earlier Terset 1.7 runs at low reasoning effort');
  });

  it('gives both package READMEs the same headings, in the agreed order', () => {
    expect(h2Headings(read(README_FILES.js))).toEqual(PACKAGE_README_HEADINGS);
    expect(h2Headings(read(README_FILES.py))).toEqual(PACKAGE_README_HEADINGS);
  });

  it('keeps every shared section the same text in both package READMEs', () => {
    const js = sections(read(README_FILES.js));
    const py = sections(read(README_FILES.py));
    for (const heading of PACKAGE_README_HEADINGS) {
      if (PER_LANGUAGE.has(heading)) continue;
      expect(py.get(heading), heading).toBe(js.get(heading));
    }
  });

  it('starts each package README with its official line under the title', () => {
    for (const id of ['js', 'py'] as const) {
      const lines = read(README_FILES[id]).split('\n');
      const title = lines.findIndex((line) => line.includes('<h1'));
      const first = lines.slice(title + 1).find((line) => line.trim() !== '');
      expect(first, README_FILES[id]).toContain('The official');
      expect(first, README_FILES[id]).toContain(OFFICIAL_LINE[id]);
    }
  });

  it('never says the Python package is coming soon, anywhere in the repository', () => {
    const files = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
    expect(files.length).toBeGreaterThan(10);
    const text = /\.(md|ts|tsx|txt|toml|json|py|html|css)$/u;
    const hits = files.filter((path) => text.test(path) && read(path).includes(STALE_PYPI));
    expect(hits).toEqual([]);
  });

  it('sends the rules line right before the data and uses static rules for a shared system prompt', () => {
    for (const lang of DOC_LANGS) {
      const [, placement] = quickStartSteps(lang);
      expect(placement).toContain('right before the data');
      expect(placement).toContain(lang === 'js' ? 'staticRules' : lang === 'go' ? 'StaticRules' : 'static_rules');
    }
    expect(RULES_PLACEMENT).toContain('right before the data');
    expect(RULES_INTRO.join(' ')).toContain('shared or cached system prompt');
    const files = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.md', 'apps/site/src'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter((path) => path !== '' && !path.startsWith('output/'));
    expect(files.length).toBeGreaterThan(10);
    const hits = files.filter((path) => /\.(md|ts|tsx)$/u.test(path) && read(path).includes(STALE_PLACEMENT));
    expect(hits).toEqual([]);
  });
});

describe('when not to use it', () => {
  it('shows why the two config examples stay close to compact JSON', () => {
    const [noLists] = WHEN_NOT;
    expect(noLists?.text).toBe('Small config files can stay close to compact JSON. The config example uses no rules and ties compact JSON on o200k_base.');
    const config = encode(SAMPLES.config);
    expect(config).toBe(encode(SAMPLES.config, { format: '1.1' }));
    expect(rulesFor(config)).toBe('');
    if (COUNTERS === null) throw new Error('the bench counts are pending');
    expect(COUNTERS.o200k.samples.config).toMatchObject({ json: 99, terset: 99 });
    expect(COUNTERS.o200k.cases.find((row) => row.name === 'Deep nested config')).toMatchObject({ json: 251, terset: 250 });
  });
});

describe('channels that rewrite whitespace', () => {
  it('fails to decode once tabs become spaces or a trailing tab is trimmed', () => {
    const item = WHEN_NOT.find((entry) => entry.title === 'Channels that rewrite whitespace.');
    expect(item?.text).toContain('tabs into spaces or trims tabs at the end of a line');
    // The second user has no note, so its row ends in a tab.
    const text = encode({ users: [{ id: 1, note: 'a' }, { id: 2 }, { id: 3, note: 'b' }] });
    expect(text).toMatch(/\t\n/u);
    expect(() => decode(text.replaceAll('\t', '    '))).toThrow();
    expect(() => decode(text.split('\n').map((line) => line.trimEnd()).join('\n'))).toThrow();
  });
});

describe('cheat sheet', () => {
  it('shows a real path entry in the path example', () => {
    const example = CHEAT_SHEET.find((input) => input.id === 'path');
    if (example === undefined) throw new Error('the path example is missing');
    const text = encode(example.value);
    expect(text.split('\n')[0]).toBe('forecast/hours[6]:');
    expect(text).not.toBe(encode(example.value, { format: '1.1' }));
    expect(example.about).toContain('`forecast/hours`');
  });
});

describe('package facts', () => {
  it('explains why the count line can make a tiny table larger than JSON', () => {
    const field = 'x'.repeat(28);
    const value = [{ [field]: { x: 1, y: 2, z: 3 } }, { [field]: { x: 4, y: 5, z: 6 } }];
    const text = encode(value);
    expect(text).toMatch(/^\[2\]\n/u);
    expect(Buffer.byteLength(text)).toBe(108);
    expect(Buffer.byteLength(JSON.stringify(value))).toBe(107);
    const summary = API.find((entry) => entry.id === 'encode')?.summary;
    expect(summary).toContain('For lists, the encoder uses a table only if the header and rows are shorter in UTF-8 bytes than compact JSON.');
    expect(summary).toContain('The list check excludes the count line, so a tiny list table can be larger than compact JSON.');
  });

  it('explains why keyed maps compare the complete field', () => {
    const field = 'x'.repeat(27);
    const value = { longRootName: { a: { [field]: { x: 1, y: 2, z: 3 } }, b: { [field]: { x: 4, y: 5, z: 6 } } } };
    const fallback = `longRootName: ${JSON.stringify(value.longRootName)}`;
    const table = `longRootName{2}:\n@key\t${field}.x\t${field}.y\t${field}.z\na\t1\t2\t3\nb\t4\t5\t6`;
    expect(Buffer.byteLength(table)).toBe(Buffer.byteLength(fallback));
    expect(encode(value)).toBe(fallback);
    expect(runPy(`from terset import encode\nprint(encode(${JSON.stringify(value)}))`)).toBe(fallback);
    const summary = API.find((entry) => entry.id === 'encode')?.summary;
    expect(summary).toContain('A keyed map uses a table only if the complete named block, including the count line, is shorter in UTF-8 bytes than the field with compact JSON.');
    const rows = Array.from({ length: 44 }, () => ({ v: 1 }));
    const shorterName = { m: value.longRootName, t: { rows } };
    const paths = `m/a/${field}: {"x":1,"y":2,"z":3}\nm/b/${field}: {"x":4,"y":5,"z":6}\nt/rows[44]:\nv==1` + '\n'.repeat(rows.length);
    expect(encode(shorterName)).toBe(paths);
    expect(runPy(`from terset import encode\nprint(encode(${JSON.stringify(shorterName)}))`)).toBe(paths);
  });

  it('matches each package version, runtime and export list', () => {
    const npm = JSON.parse(read('packages/terset/package.json')) as { version: string; engines: { node: string } };
    const pyproject = read('packages/terset-py/pyproject.toml');
    const cargo = read('packages/terset-rs/Cargo.toml');
    expect(npm.version).toBe(PACKAGE_VERSION);
    expect(pyproject).toContain(`version = "${PACKAGE_VERSION}"`);
    expect(cargo).toContain(`version = "${PACKAGE_VERSION}"`);
    expect(INSTALL.js.note).toContain(`Node ${npm.engines.node.replace('>=', '')} and up`);
    const python = /requires-python = ">=(\d+\.\d+)"/u.exec(pyproject)?.[1];
    expect(INSTALL.py.note).toContain(`Python ${python ?? 'unknown'} and up`);
    const rust = /rust-version = "(\d+\.\d+)"/u.exec(cargo)?.[1];
    expect(INSTALL.rs.note).toContain(`Rust ${rust ?? 'unknown'} and up`);
    expect(INSTALL.go.note).toContain('Go 1.22 and up');

    const index = read('packages/terset/src/index.ts');
    const jsNames = [...index.matchAll(/export (?:type )?\{([^}]+)\}/gu)].flatMap((match) => (match[1] ?? '').split(',').map((name) => name.trim()));
    expect([...jsNames].sort()).toEqual([...PUBLIC_EXPORTS.js].sort());

    const all = /__all__ = \[([^\]]+)\]/u.exec(read('packages/terset-py/src/terset/__init__.py'))?.[1] ?? '';
    const pyNames = [...all.matchAll(/"([^"]+)"/gu)].map((match) => match[1]);
    expect([...pyNames].sort()).toEqual([...PUBLIC_EXPORTS.py].sort());
  });

  it('documents every export in the API reference', () => {
    for (const name of PUBLIC_EXPORTS.go) expect(EXPORTS_LINE.go).toContain(`\`${name}\``);
    expect(PUBLIC_EXPORTS.go).toEqual(expect.arrayContaining(['NewRowScanner', 'AppendLogAnswer', 'EncodeRowsStream', 'LogSliceKind', 'ErrWriteProfile']));
    const documented = API.flatMap((entry) => [entry.name.js, entry.name.py, entry.name.rs, entry.name.go]);
    for (const name of ['encode', 'decode', 'rulesFor', 'rules_for', 'staticRules', 'static_rules', 'RULES', 'writePrompt', 'write_prompt', 'readRows', 'read_rows', 'Encode', 'Decode', 'RulesFor', 'EncodeWithRules', 'StaticRules', 'WritePrompt', 'ReadRows', 'FormatLogRow']) expect(documented).toContain(name);
  });

  it('explains provisional rows and incremental appends in every language', () => {
    for (const lang of DOC_LANGS) {
      const reference = API.map(entry => entry.differs[lang]).join(' ');
      expect(reference).toContain('provisional');
      expect(reference).toContain(lang === 'js' ? 'formatLogRow' : lang === 'go' ? 'FormatLogRow' : 'format_log_row');
      expect(reference).toContain('O(1)');
    }
  });

  it('gives every heading on /docs its own anchor id', () => {
    const ids = [...DOCS_SECTIONS.map((section) => section.id), ...CHEAT_SHEET.map((input) => `cheat-${input.id}`), ...API.map((entry) => entry.id)];
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(repeated).toEqual([]);
  });

  it('lists only error messages that both packages raise word for word', () => {
    const js = [
      read('packages/terset/src/terset.ts'),
      read('packages/terset/src/encode-options.ts'),
      read('packages/terset/src/entry-syntax.ts'),
      read('packages/terset/src/cell-syntax.ts'),
    ];
    const py = read('packages/terset-py/src/terset/_terset.py');
    const missing = ERROR_MESSAGES.map((item) => item.message)
      .filter((message) => !js.some((source) => source.includes(message)) || !py.includes(message));
    expect(missing).toEqual([]);
  });
});

/** Runs a JavaScript or TypeScript example against the site's encoder and returns what it printed. */
function runJs(code: string, typescript: boolean): string {
  const body = code
    .split('\n')
    .filter((line) => !line.startsWith('import '))
    .join('\n');
  const plain = typescript ? stripTypeScriptTypes(body) : body;
  const printed: string[] = [];
  const fakeConsole = { log: (...parts: unknown[]) => printed.push(parts.map(String).join(' ')) };
  const run = runInThisContext(`(function (encode, encodeWithRules, decode, rulesFor, staticRules, RULES, writePrompt, readRows, createLog, readLog, formatLogRow, console) {\n${plain}\n})`) as (...args: unknown[]) => void;
  run(encode, encodeWithRules, decode, rulesFor, staticRules, RULES, writePrompt, readRows, createLog, readLog, formatLogRow, fakeConsole);
  return printed.join('\n');
}

/** Runs a Python example against the package source. The child gets only PATH and the package path. */
function runPy(code: string): string {
  const result = spawnSync('python3', ['-B', '-c', code], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', PYTHONPATH: new URL('packages/terset-py/src', ROOT).pathname, PYTHONDONTWRITEBYTECODE: '1' },
  });
  if (result.status !== 0) throw new Error(`python3 exited ${String(result.status)}: ${result.stderr}`);
  return result.stdout.replace(/\n$/u, '');
}

const EXAMPLES: readonly (readonly [label: string, js: CodeSample, py: CodeSample, typescript: boolean])[] = [
  ...API.map((entry) => [entry.id, entry.example.js, entry.example.py, exampleFence(entry, 'js') === 'ts'] as const),
  ['write profile', WRITE_SAMPLE.js, WRITE_SAMPLE.py, false],
];

describe('examples', () => {
  for (const [label, js, py, typescript] of EXAMPLES) {
    it(`prints the documented output for the ${label} example in JavaScript`, () => {
      expect(runJs(js.code, typescript)).toBe(js.output);
    });
    it(`prints the documented output for the ${label} example in Python`, () => {
      expect(runPy(py.code)).toBe(py.output);
    });
  }
});

describe('write profile links', () => {
  it('points the rules link at a heading the format page renders', () => {
    const anchor = new URL(WRITE_PROFILE_URL).hash.slice(1);
    const ids = parseMarkdown(withoutTitle(read('packages/terset/SPEC.md'))).headings.map((heading) => heading.id);
    expect(ids).toContain(anchor);
  });

  it('states the path rule the package enforces', () => {
    const columns = (path: string) => [{ path, type: 'string' as const }];
    for (const path of ['a', '_a.$b', 'A9-x.b_c$']) expect(() => writePrompt(columns(path))).not.toThrow();
    for (const path of ['9a', '-a', 'a.b.c', 'a b', 'é', 'a.', '.a']) expect(() => writePrompt(columns(path))).toThrow(SyntaxError);
  });
});
