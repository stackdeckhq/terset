// Fills the content templates with text the generate script produced.
// Placeholders: {{RULES}}, {{USAGE}}, {{PYUSAGE}}, {{RSUSAGE}}, {{GOUSAGE}}, {{RELEASE}}, {{INSTALL}}, {{COMMANDS}}, {{FORMAT}},
// {{QUALITY}}, {{BENCH}}, {{VERDICT}}, {{NUMBERS}}, {{NOT}} and {{EXAMPLE:<id>}}.
// An unknown placeholder, or one left behind, is an error.
import { PENDING_NOTE, benchSummary, jsonWinsNote } from '../src/data/bench.ts';
import type { BenchFile } from '../src/data/bench.ts';
import { SWEEP } from '../src/data/sweep.ts';
import { verdictLine, verdictNotLines, verdictNumbers } from '../src/data/verdict.ts';
import { FORMAT_LINE, IMPLEMENTATIONS } from '../src/data/docs.ts';
import { DEFAULT_FORMAT, FROZEN_FORMAT } from '../src/data/versions.ts';
import type { GeneratedSamples } from '../src/data/generated-schema.ts';
import { QUALITY_FAIRNESS, QUALITY_LIMITS, QUALITY_SUMMARY } from '../src/data/quality.ts';
import { CRATE_NAME, GO_MODULE_PATH, PACKAGE_NAME, PYPI_NAME, RELEASE_LINE, REPO_URL } from '../src/data/site.ts';
import { GO_IMPORT_LINE, GO_USAGE_LINES, IMPORT_LINE, PY_IMPORT_LINE, PY_USAGE_LINES, RS_IMPORT_LINE, RS_USAGE_LINES, USAGE_LINES } from '../src/lib/format.ts';

/** The release sentence, from the one place in src/data/site.ts. */
const RELEASE_TEXT = `${RELEASE_LINE}. Source: ${REPO_URL}`;
const INSTALL_TEXT = `Official packages: \`${PACKAGE_NAME}\` on npm, \`${PYPI_NAME}\` on PyPI, \`${CRATE_NAME}\` on crates.io and \`${GO_MODULE_PATH}\` for Go. Packages with similar names are not Terset.`;

const bullets = (lines: readonly string[]): string => lines.map((line) => `- ${line}`).join('\n');

const PLACEHOLDER =/\{\{([A-Z]+)(?::([a-z]+))?\}\}/gu;

function example(generated: GeneratedSamples, id: string): string {
  const doc = Object.entries(generated.docExamples).find(([key]) => key === id)?.[1];
  if (doc === undefined) throw new Error(`No generated doc example "${id}"`);
  return `\`\`\`terset\n${doc.terset}\n\`\`\`\n\nThe same data as JSON:\n\n\`\`\`json\n${doc.json}\n\`\`\``;
}

/** The token result in plain sentences, computed from the bench file. */
function benchText(bench: BenchFile): string {
  if (bench.status === 'pending') return `Token counts are pending. Do not quote a saving. ${PENDING_NOTE}`;
  return [benchSummary(bench), jsonWinsNote(bench)].filter((line) => line !== '').join(' ');
}

export function renderContent(template: string, generated: GeneratedSamples, bench: BenchFile): string {
  const out = template.replace(PLACEHOLDER, (match, name: string, arg: string | undefined) => {
    if (name === 'RULES') return generated.rules;
    if (name === 'USAGE') return [IMPORT_LINE, ...USAGE_LINES].join('\n');
    if (name === 'PYUSAGE') return [PY_IMPORT_LINE, ...PY_USAGE_LINES].join('\n');
    if (name === 'GOUSAGE') return [GO_IMPORT_LINE, ...GO_USAGE_LINES].join('\n');
    if (name === 'RSUSAGE') return [RS_IMPORT_LINE, ...RS_USAGE_LINES].join('\n');
    if (name === 'RELEASE') return RELEASE_TEXT;
    if (name === 'INSTALL') return INSTALL_TEXT;
    if (name === 'COMMANDS') return new Intl.ListFormat('en', { type: 'disjunction' }).format(IMPLEMENTATIONS.map(({ install }) => `\`${install}\``));
    if (name === 'FORMAT') return FORMAT_LINE;
    if (name === 'FORMATRANGE') return `${FROZEN_FORMAT} through ${DEFAULT_FORMAT}`;
    if (name === 'QUALITY') return `${QUALITY_SUMMARY} ${QUALITY_FAIRNESS} ${QUALITY_LIMITS}`;
    if (name === 'BENCH') return benchText(bench);
    if (name === 'VERDICT') return verdictLine(bench);
    if (name === 'NUMBERS') return bullets(verdictNumbers(bench, SWEEP));
    if (name === 'NOT') return bullets(verdictNotLines(bench));
    if (name === 'EXAMPLE' && arg !== undefined) return example(generated, arg);
    throw new Error(`Unknown placeholder ${match}`);
  });
  if (out.includes('{{')) throw new Error('A placeholder was left in the rendered text');
  return out;
}
