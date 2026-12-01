// The write profile result: models writing records instead of reading them. The Writing
// section of /benchmark, /benchmark.md and the READMEs all render it from here. Every figure
// comes from write-profile-results.json, which scripts/write-profile.ts builds from the
// published run. No number is typed here. A claim the data no longer supports throws.
import { formatCount } from './bench.ts';
import type { WriteProfileFile } from './write-profile-run.ts';
import { WRITE_PROFILE_FORMS } from './accuracy-ids.ts';
import { WORKLOAD_MODEL_NAMES, blob, listPhrase } from './workload.ts';
import { REPO_URL } from './site.ts';

type Model = WriteProfileFile['models'][number];

export const WRITE_PROFILE_TITLE = 'Writing records';
/** The id of the section, for links from elsewhere on the site. */
export const WRITE_PROFILE_ANCHOR = 'writing';
export const WRITE_PROFILE_HEAD = ['Model', 'JSON answers', 'TOON answers', 'Write profile answers', 'Fewer than JSON', 'Fewer than TOON'] as const;
export const WRITE_PROFILE_TABLE_NOTE = 'Output tokens over every set, as each model reported them. Each model chose its own JSON spacing. The last two columns compare the write profile with JSON and with TOON.';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (count: number): string => NUMBER_WORDS[count] ?? formatCount(count);

const name = (model: Model): string => WORKLOAD_MODEL_NAMES[model.id];

/** "47.2%": how much smaller `value` is than `base`. Throws when it is not smaller. */
export function fewerThan(value: number, base: number): string {
  if (value >= base) throw new Error(`Expected ${String(value)} to be under ${String(base)}`);
  return `${(Math.round(((base - value) / base) * 1000) / 10).toFixed(1)}%`;
}

/** Throws unless every form got every task exactly right, the only result the lines below describe. */
function allExact(file: WriteProfileFile): void {
  const missed = file.models.some(({ scores }) => WRITE_PROFILE_FORMS.some((form) => scores[form].exact !== file.tasks));
  if (missed) throw new Error('A form missed a task, so the text no longer fits the run');
}

/** "5 to 100". */
function countRange(file: WriteProfileFile): string {
  const low = file.recordCounts[0];
  const high = file.recordCounts.at(-1);
  if (low === undefined || high === undefined) throw new Error('No record counts');
  return low === high ? formatCount(low) : `${formatCount(low)} to ${formatCount(high)}`;
}

/** The two savings per model, the first model in full. */
function savings(file: WriteProfileFile): readonly { readonly name: string; readonly json: string; readonly toon: string }[] {
  return file.models.map((model) => ({
    name: name(model),
    json: fewerThan(model.scores.profile.outputTokens, model.scores.json.outputTokens),
    toon: fewerThan(model.scores.profile.outputTokens, model.scores.toon.outputTokens),
  }));
}

/** What was tested and what came out, for the page and benchmark.md. */
export function writeProfileResultLines(file: WriteProfileFile): readonly string[] {
  allExact(file);
  const [first, ...rest] = savings(file);
  if (first === undefined) throw new Error('No models');
  return [
    `${listPhrase(file.models.map(name))} each wrote the same ${formatCount(file.tasks)} sets of invented records three ways: as JSON, as TOON and with the write profile.`,
    `Every form got all ${formatCount(file.tasks)} of ${formatCount(file.tasks)} exactly right on ${file.models.length === 2 ? 'both models' : 'every model'}.`,
    `The write profile used ${first.json} fewer output tokens than JSON and ${first.toon} fewer than TOON on ${first.name}.`,
    ...rest.map((item) => `On ${item.name} it used ${item.json} and ${item.toon} fewer.`),
  ];
}

/** What these numbers do not show. */
export function writeProfileLimits(file: WriteProfileFile): readonly string[] {
  return [
    'This is one run.',
    `The records are synthetic. There are ${word(file.shapes.length)} record shapes and ${countRange(file)} records per set.`,
    'Records are flat or have one level of nesting, such as `address.city`. Lists inside records, keyed maps and deeper nesting were not tested.',
  ];
}

export function writeProfileMethod(file: WriteProfileFile): readonly string[] {
  return [
    'Each task gives the records as plain sentences. The model writes them back in the asked form.',
    'JSON and TOON got the same instructions. The write profile prompt came from `writePrompt(columns)` alone.',
    `Code read each answer back and compared it with the expected records, in order, with field order and types. Each call had an output limit of ${formatCount(file.perCallMaxOutputTokens)} tokens.`,
    // The schema holds failedCalls at 0, so a run with a failed call cannot reach this line.
    `The run made ${formatCount(file.calls)} calls. None failed.`,
  ];
}

/** One row per model: output tokens per form, then the write profile's saving against JSON and TOON. */
export function writeProfileRows(file: WriteProfileFile): readonly (readonly string[])[] {
  return file.models.map((model, index) => {
    const saved = savings(file)[index];
    if (saved === undefined) throw new Error('No saving');
    const { json, toon, profile } = model.scores;
    return [name(model), formatCount(json.outputTokens), formatCount(toon.outputTokens), formatCount(profile.outputTokens), `${saved.json} fewer`, `${saved.toon} fewer`];
  });
}

export interface WriteProfileLink {
  readonly label: string;
  readonly href: string;
}

/** The run's answers and report, then the frozen tasks and their freeze record. */
export function writeProfileLinks(file: WriteProfileFile): readonly WriteProfileLink[] {
  const run = `${file.publishedPath}/${file.runId}`;
  return [
    { label: 'Every answer and its score', href: blob(`${run}.json`) },
    { label: 'The run report', href: blob(`${run}.md`) },
    { label: 'The frozen tasks', href: `${REPO_URL}/tree/main/${file.tasksPath}` },
    { label: 'How the tasks were made and the prompts', href: blob(`${file.tasksPath}/README.md`) },
  ];
}

const markdownRow = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
const bullets = (lines: readonly string[]): string => lines.map((line) => `- ${line}`).join('\n');

/** The section for /benchmark.md, with the same facts in the same order as the page. */
export function writeProfileMarkdown(file: WriteProfileFile): readonly string[] {
  const table = [markdownRow(WRITE_PROFILE_HEAD), markdownRow(WRITE_PROFILE_HEAD.map(() => '---')), ...writeProfileRows(file).map(markdownRow)].join('\n');
  return [
    `## ${WRITE_PROFILE_TITLE}`,
    ...writeProfileResultLines(file),
    table,
    WRITE_PROFILE_TABLE_NOTE,
    '### Limits',
    bullets(writeProfileLimits(file)),
    '### How it ran',
    bullets(writeProfileMethod(file)),
    `The run files and the tasks: ${writeProfileLinks(file).map((link) => `[${link.label}](${link.href})`).join(', ')}.`,
  ];
}

/** "In one run on invented records, the write profile used fewer output tokens than JSON on both models." Throws when it did not. */
export function writeProfileFewerLine(file: WriteProfileFile): string {
  allExact(file);
  if (!file.models.every(({ scores }) => scores.profile.outputTokens < scores.json.outputTokens)) {
    throw new Error('The write profile did not use fewer output tokens than JSON on every model');
  }
  return `In one run on invented records, the write profile used fewer output tokens than JSON on ${file.models.length === 2 ? 'both models' : 'every model'}.`;
}

/** The package release that added the write profile. */
export const WRITE_PROFILE_SINCE = '0.8.0';

/** The home page mention: what it is for, its scope, then the measured result. */
export function writeProfileHomeLine(file: WriteProfileFile): string {
  return `New in ${WRITE_PROFILE_SINCE}: the write profile, for records a model writes back. It covers flat records and one level of nested objects. ${writeProfileFewerLine(file)}`;
}

/** The measured result in one paragraph, for the READMEs. The served docs name no model vendor, so they leave it out. */
export function writeProfileReadmeLine(file: WriteProfileFile): string {
  allExact(file);
  const [first, second, ...rest] = savings(file);
  if (first === undefined || second === undefined || rest.length > 0) throw new Error('The README line names exactly two models');
  return [
    `On ${file.runOn}, ${first.name} and ${second.name} each wrote ${formatCount(file.tasks)} sets of invented records as JSON, TOON and the write profile.`,
    `Every format got all ${formatCount(file.tasks)} exactly right on both models.`,
    `The write profile used ${first.json} fewer output tokens than JSON and ${first.toon} fewer than TOON on ${first.name}, and ${second.json} and ${second.toon} fewer on ${second.name}.`,
    `This is one run on synthetic records, with ${word(file.shapes.length)} record shapes and ${countRange(file)} records per set.`,
  ].join(' ');
}
