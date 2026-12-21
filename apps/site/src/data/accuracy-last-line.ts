// Secondary final-line scoring table derived from the published accuracy runs.
// Strict scoring stays primary; this module renders the reproducible sensitivity check
// where an answer also counts if its normalized final non-empty line matches ground truth.
import { pairsCell } from './accuracy-paired.ts';
import type { AccuracyFile, AccuracyFormat, AccuracyModel } from './accuracy-schema.ts';

export const LAST_LINE_TITLE = 'Secondary check: final-line scoring';
export const LAST_LINE_HEAD = ['Model', 'Terset', 'Compact JSON', 'Pretty JSON', 'TOON', 'Only Terset / Only JSON'] as const;
const FORMAT_ORDER: readonly AccuracyFormat[] = ['terset', 'json-compact', 'json-pretty', 'toon'];

export const LAST_LINE_NOTE = 'Some models included working before their answer. The table below shows strict score -> final-line score (counting an answer when strict scoring passes or the normal scoring rules accept its final non-empty line after stripping outer Markdown bold, backticks and quotes), applied identically to every format. Strict scoring remains primary.';

/** Under the final-line table: what its last column means. */
export const LAST_LINE_PAIRS_NOTE = 'Only Terset / Only JSON counts questions where exactly one of Terset and compact JSON was right, strict -> final line.';

export const LAST_LINE_README_NOTE = 'Some models included working before their answer. The benchmark page also shows how scores change when the same final-line check is applied to every format.';

/** True when every model and format in the file records a last-line score, with final-line pairs against compact JSON. */
export function hasLastLineScores(file: AccuracyFile): boolean {
  return file.models.length > 0 && file.models.every((model) => model.pairedLastLine !== undefined && model.rows.every((row) => row.lastLineCorrect !== undefined));
}

function pairsChange(model: AccuracyModel): string {
  if (model.pairedLastLine === undefined) throw new Error(`Missing final-line pairs for ${model.id}`);
  return `${pairsCell(model.paired)} -> ${pairsCell(model.pairedLastLine)}`;
}

function formatCell(model: AccuracyModel, format: AccuracyFormat): string {
  const row = model.rows.find((item) => item.format === format);
  if (row?.lastLineCorrect === undefined) throw new Error(`Missing last-line score for ${model.id} ${format}`);
  return `${String(row.correct)} -> ${String(row.lastLineCorrect)}`;
}

/** One row per model, showing strict -> final-line correct counts out of file.questions, then the pairs against compact JSON. */
export function lastLineTableRows(file: AccuracyFile, shortName: (model: AccuracyModel) => string): readonly (readonly string[])[] {
  return file.models.map((model) => [shortName(model), ...FORMAT_ORDER.map((format) => formatCell(model, format)), pairsChange(model)]);
}

const markdownRow = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

/** Markdown section for /benchmark.md. Empty when last-line scores are absent. */
export function lastLineMarkdown(file: AccuracyFile, shortName: (model: AccuracyModel) => string): readonly string[] {
  if (!hasLastLineScores(file)) return [];
  const table = [
    markdownRow(LAST_LINE_HEAD),
    markdownRow(['---', '---:', '---:', '---:', '---:', '---:']),
    ...lastLineTableRows(file, shortName).map(markdownRow),
  ].join('\n');
  return [
    `### ${LAST_LINE_TITLE}`,
    LAST_LINE_NOTE,
    `Counts are out of ${String(file.questions)} questions.`,
    table,
    LAST_LINE_PAIRS_NOTE,
  ];
}
