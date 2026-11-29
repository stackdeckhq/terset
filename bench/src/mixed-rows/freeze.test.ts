import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { hash, loadSuite, suiteNameSchema } from '../data.ts';

it('matches the committed freeze in two processes with different timezones and locales', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terset-mixed-rows-'));
  try {
    const script = fileURLToPath(new URL('./freeze.ts', import.meta.url));
    const first = join(root, 'first');
    const second = join(root, 'second');
    execFileSync(process.execPath, [script, first],
      { env: { ...process.env, TZ: 'Pacific/Honolulu', LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' }, stdio: 'pipe' });
    execFileSync(process.execPath, [script, second],
      { env: { ...process.env, TZ: 'Asia/Tokyo', LANG: 'ja_JP.UTF-8', LC_ALL: 'ja_JP.UTF-8' }, stdio: 'pipe' });
    for (const name of ['datasets.json', 'questions.json'] as const) {
      const committed = await readFile(new URL(`../../data/mixed-rows/${name}`, import.meta.url));
      expect(committed.equals(await readFile(join(first, name))), name).toBe(true);
      expect(committed.equals(await readFile(join(second, name))), name).toBe(true);
    }
  } finally { await rm(root, { recursive: true }); }
});

it('records the SHA-256 of the generator source', async () => {
  const source = await readFile(new URL('./generate.ts', import.meta.url));
  const suite = loadSuite(suiteNameSchema.parse('mixed-rows'));
  expect(suite.source).toEqual({ generatorSource: 'bench/src/mixed-rows/generate.ts', generatorSha256: hash(source),
    seed: 20261128, referenceDate: '2026-11-28T00:00:00.000Z' });
});
