// Plain-text size of the benchmark data, for one short line on /benchmark.
// Every figure comes from bytes-results.json, which `pnpm bytes` writes.
import raw from './bytes-results.json' with { type: 'json' };
import type { BytesFile } from './bytes-schema.ts';
import { KIND_LABELS } from './accuracy.ts';
import { formatCount } from './bench.ts';
import { DEFAULT_FORMAT } from './versions.ts';
import { listPhrase } from './workload.ts';

/** Typed without zod, so the browser skips it. data-check.ts proves it against BytesFileSchema. */
export const BYTES = raw as BytesFile;

/** "flat tables, nested orders, ... and nested groups": each measured data set by its accuracy table name. Throws on an unnamed one. */
function datasetNames(file: BytesFile): string {
  const names = file.datasets.map((id) => {
    const found = Object.entries(KIND_LABELS).find(([kind]) => kind === id);
    if (found === undefined) throw new Error(`The bytes data set "${id}" has no name in KIND_LABELS`);
    return found[1].phrase;
  });
  return listPhrase(names);
}

/** One line, inline Markdown: Terset first and bold, then TOON and compact JSON, raw then gzipped. */
export function bytesLine(file: BytesFile): string {
  const { terset, toon } = file.totals;
  const json = file.totals['json-compact'];
  return [
    `In plain bytes, with no tokenizer, the ${String(file.datasets.length)} data sets of the accuracy runs (${datasetNames(file)}) take **${formatCount(terset.raw)}** as Terset ${DEFAULT_FORMAT}, ${formatCount(toon.raw)} as TOON and ${formatCount(json.raw)} as compact JSON.`,
    `Gzipped: **${formatCount(terset.gzip)}**, ${formatCount(toon.gzip)} and ${formatCount(json.gzip)}.`,
  ].join(' ');
}
