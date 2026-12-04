import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { hash, loadSuite, suiteNameSchema } from '../data.ts';

it('reproduces the frozen health suite in two processes with different locales and timezones', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terset-health-'));
  try {
    const script = fileURLToPath(new URL('./freeze.ts', import.meta.url));
    const first = join(root, 'first');
    const second = join(root, 'second');
    execFileSync(process.execPath, [script, first],
      { env: { ...process.env, TZ: 'Pacific/Honolulu', LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' }, stdio: 'pipe' });
    execFileSync(process.execPath, [script, second],
      { env: { ...process.env, TZ: 'Asia/Tokyo', LANG: 'ja_JP.UTF-8', LC_ALL: 'ja_JP.UTF-8' }, stdio: 'pipe' });
    const suite = loadSuite(suiteNameSchema.parse('health'));
    const readme = await readFile(new URL('../../data/health/README.md', import.meta.url), 'utf8');
    for (const name of ['datasets.json', 'questions.json'] as const) {
      const committed = await readFile(new URL(`../../data/health/${name}`, import.meta.url));
      expect(committed.equals(await readFile(join(first, name))), name).toBe(true);
      expect(committed.equals(await readFile(join(second, name))), name).toBe(true);
      expect(suite.hashes[name]).toBe(hash(committed));
      expect(readme).toContain(`| \`${name}\` | ${committed.length} | ${hash(committed)} |`);
    }
  } finally { await rm(root, { recursive: true }); }
});

it('records the source hash, seed and reference date', async () => {
  const source = await readFile(new URL('./generate.ts', import.meta.url));
  const suite = loadSuite(suiteNameSchema.parse('health'));
  expect(suite.source).toEqual({
    generatorSource: 'bench/src/health/generate.ts',
    generatorSha256: hash(source),
    seed: 20261204,
    referenceDate: '2026-12-04T00:00:00.000Z',
  });
  const readme = await readFile(new URL('../../data/health/README.md', import.meta.url), 'utf8');
  expect(readme).toContain(`| \`bench/src/health/generate.ts\` | ${source.length} | ${hash(source)} |`);
});
