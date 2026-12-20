// Paired accuracy comparisons, dataset drops, reasoning effort, and Holm adjustment lines.
import type { AccuracyFile, AccuracyKind, AccuracyKindId, AccuracyModel } from './accuracy-schema.ts';
import { formatCount } from './bench.ts';
import { DEFAULT_FORMAT } from './versions.ts';

export interface PairedFormatHelpers {
  readonly countWord: (value: number) => string;
  readonly listPhrase: (items: readonly string[]) => string;
  readonly shortModelName: (model: AccuracyModel) => string;
  readonly kindLabels: Readonly<Record<AccuracyKindId, { readonly label: string; readonly phrase: string }>>;
  readonly kindModel: (item: AccuracyKind, model: AccuracyModel) => AccuracyKind['models'][number];
}

export function formatAccuracyComparison(file: AccuracyFile, helpers: Pick<PairedFormatHelpers, 'listPhrase' | 'shortModelName'>): string {
  const changes = file.models.map((model) => ({
    name: helpers.shortModelName(model),
    delta: model.paired.tersetOnlyWins - model.paired.compactOnlyWins,
  }));
  const results = [1, -1, 0].flatMap((sign) => {
    const group = changes.filter(({ delta }) => Math.sign(delta) === sign);
    if (!group.length) return [];
    const direction = sign > 0 ? 'more' : 'fewer';
    return [helpers.listPhrase(group.map(({ name, delta }, index) => {
      if (!delta) return `${name} got the same number right`;
      const count = Math.abs(delta);
      const unit = count === 1 ? 'answer' : 'answers';
      return `${name} got ${formatCount(count)} ${direction}${index === 0 ? ` ${unit} right` : ''}`;
    }))];
  });
  return `With Terset instead of compact JSON, ${results.join('. ')}.`;
}

/** Every data set where Terset scored fewer right answers than compact JSON, worst first per model. */
export function formatPackedDataLine(file: AccuracyFile, helpers: Pick<PairedFormatHelpers, 'shortModelName' | 'kindLabels' | 'kindModel'>): string | null {
  if (file.tersetFormat !== DEFAULT_FORMAT) return null;
  const gaps = file.models.flatMap((model) => {
    const losses = file.kinds
      .map((item) => ({ label: helpers.kindLabels[item.kind].phrase, delta: helpers.kindModel(item, model).correctDelta }))
      .filter((entry) => entry.delta < 0)
      .sort((a, b) => a.delta - b.delta);
    if (!losses.length) return [];
    const list = losses.map((entry) => `${String(entry.delta)} on ${entry.label}`).join(', ');
    return [`${helpers.shortModelName(model)} (${list})`];
  });
  if (!gaps.length) return null;
  return `Data sets where Terset scored lower than compact JSON: ${gaps.join('; ')}.`;
}

/** True when multiple models share o200k_base counts and identical per-kind input tokens. */
export function hasSharedKindTokens(file: AccuracyFile): boolean {
  if (file.models.length <= 1 || !file.models.every((model) => model.inputTokensFrom === 'o200k_base')) return false;
  return file.kinds.every((item) => {
    const first = item.models[0]?.inputTokens;
    if (first === undefined) return false;
    return item.models.every(
      (entry) =>
        entry.inputTokens.terset === first.terset
        && entry.inputTokens['json-compact'] === first['json-compact']
        && entry.inputTokens['json-pretty'] === first['json-pretty']
        && entry.inputTokens.toon === first.toon,
    );
  });
}

export function pairedLine(model: AccuracyModel): string {
  const { tersetOnlyWins, compactOnlyWins, pValue } = model.paired;
  const p = pValue < 0.0001 ? '< 0.0001' : `= ${String(Number(pValue.toFixed(4)))}`;
  const unit = tersetOnlyWins === 1 ? 'question' : 'questions';
  return `Only Terset was right on ${formatCount(tersetOnlyWins)} ${unit}, only compact JSON on ${formatCount(compactOnlyWins)} (exact two-sided McNemar p ${p}, unadjusted).`;
}

/** Reasoning effort recorded by the runs, checked against the data. */
export function formatReasoningEffortLine(file: AccuracyFile, helpers: Pick<PairedFormatHelpers, 'countWord' | 'listPhrase' | 'shortModelName'>): string | null {
  const efforts = file.models.map((model) => ({ name: helpers.shortModelName(model), effort: model.reasoningEffort }));
  const present = efforts.filter((entry): entry is { name: string; effort: NonNullable<AccuracyModel['reasoningEffort']> } => entry.effort !== undefined);
  if (!present.length) return null;
  const unique = [...new Set(present.map((entry) => entry.effort))];
  if (present.length === file.models.length && unique.length === 1 && unique[0]) {
    const subject = file.models.length === 1 ? 'This run' : file.models.length === 2 ? 'Both runs' : `All ${helpers.countWord(file.models.length)} runs`;
    return `${subject} used ${unique[0]} reasoning effort.`;
  }
  return `Reasoning effort: ${helpers.listPhrase(present.map((entry) => `${entry.name} ${entry.effort}`))}.`;
}

/** Exact Holm-Bonferroni check across all paired McNemar tests in the file. */
export function formatHolmNote(file: AccuracyFile, countWord: (value: number) => string): string | null {
  const count = file.models.length;
  if (count <= 1) return null;
  const sorted = file.models.map((model) => model.paired.pValue).sort((a, b) => a - b);
  let below = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    const adjusted = Math.min(1, (sorted[i] ?? 1) * (count - i));
    if (adjusted < 0.05) below += 1;
    else break;
  }
  const word = countWord(count);
  const label = `${word.charAt(0).toUpperCase()}${word.slice(1)} paired tests.`;
  if (below === 0) return `${label} None stays below 0.05 after Holm adjustment.`;
  const belowWord = countWord(below);
  return `${label} ${below === 1 ? 'One stays' : `${belowWord.charAt(0).toUpperCase()}${belowWord.slice(1)} stay`} below 0.05 after Holm adjustment.`;
}
