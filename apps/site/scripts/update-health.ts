// Writes src/data/health-data.json: offline o200k_base token counts for the
// frozen synthetic wearable and health MCP payloads in bench/data/health/.
//
//   pnpm health     recount the frozen health payloads
//
// Every Terset output is decoded after UTF-8 transport and compared with its
// JSON input before it counts.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encode as toonEncode } from '@toon-format/toon';
import { encode as tokens } from 'gpt-tokenizer/encoding/o200k_base';
import { z } from 'zod';
import { TOON_VERSION } from '../src/data/bench.ts';
import { HealthDataSchema } from '../src/data/health-data-schema.ts';
import type { HealthCase, HealthData } from '../src/data/health-data-schema.ts';
import { DEFAULT_FORMAT } from '../src/data/versions.ts';
import { decode, encode, rulesFor } from '../src/lib/format.ts';
import type { FormatVersion, JsonRoot } from '../src/lib/format.ts';

export const HEALTH_DIR = new URL('../../../bench/data/health/', import.meta.url);
export const HEALTH_DATASETS_PATH = fileURLToPath(new URL('datasets.json', HEALTH_DIR));
export const HEALTH_OUTPUT = fileURLToPath(new URL('../src/data/health-data.json', import.meta.url));
const TOKENIZER = 'o200k_base';

const HEALTH_LABELS: Readonly<Record<string, string>> = {
  'health-daily-30d': 'Daily summaries, 30 days',
  'health-daily-90d': 'Daily summaries, 90 days',
  'health-metric-30d': 'HRV metric history, 30 days',
  'health-metric-90d': 'HRV metric history, 90 days',
  'health-measurements-30d': 'Timestamped measurements, 30 days',
  'health-measurements-90d': 'Timestamped measurements, 90 days',
};

const DatasetEntrySchema = z.object({
  name: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
});

const count = (text: string): number => tokens(text).length;

function rowCount(data: Record<string, unknown>): number {
  const list = data.rows ?? data.points;
  if (!Array.isArray(list) || list.length === 0) throw new Error('Health payload is missing rows or points');
  return list.length;
}

export function countHealthCase(id: string, value: JsonRoot, decodeText: (text: string) => unknown = decode): HealthCase {
  const name = HEALTH_LABELS[id];
  if (name === undefined) throw new Error(`Unknown health dataset: ${id}`);
  if (Array.isArray(value)) throw new Error(`Health dataset ${id} must be an object`);
  const json = JSON.stringify(value);
  const tersetCount = (format?: FormatVersion): number => {
    const encoded = encode(value, format === undefined ? {} : { format });
    if (JSON.stringify(decodeText(Buffer.from(encoded, 'utf8').toString('utf8'))) !== json) {
      throw new Error(`Terset round trip failed on ${id}`);
    }
    const rules = rulesFor(encoded);
    return count(rules === '' ? encoded : `${rules}\n${encoded}`);
  };
  const toonDefault = count(toonEncode(value));
  return {
    id,
    name,
    rows: rowCount(value),
    json: count(json),
    jsonPretty: count(JSON.stringify(value, null, 2)),
    toon: Math.min(toonDefault, count(toonEncode(value, { delimiter: '\t' }))),
    toonDefault,
    terset: tersetCount(),
    terset15: tersetCount('1.5'),
  };
}

export function buildHealth(decodeText: (text: string) => unknown = decode): HealthData {
  const bytes = readFileSync(HEALTH_DATASETS_PATH);
  const datasetsSha256 = createHash('sha256').update(bytes).digest('hex');
  const parsed = z.array(DatasetEntrySchema).parse(JSON.parse(bytes.toString('utf8')));
  const cases = parsed.map((entry) => countHealthCase(entry.name, entry.data as JsonRoot, decodeText));
  return HealthDataSchema.parse({
    tokenizer: TOKENIZER,
    toonVersion: TOON_VERSION,
    tersetFormat: DEFAULT_FORMAT,
    datasetsSha256,
    cases,
  });
}

export function healthText(data: HealthData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = buildHealth();
  writeFileSync(HEALTH_OUTPUT, healthText(data));
  console.log(`Wrote ${HEALTH_OUTPUT}: ${String(data.cases.length)} health payloads.`);
}
