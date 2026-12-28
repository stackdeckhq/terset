// The write profile: a model writes rows under columns the code supplies.
// /docs, docs.md and the READMEs all render it from here.
import { NAMES, sectionTitle } from './docs.ts';
import type { CodeSample, DocLang, PerLang } from './docs.ts';
import { GO_WRITE_SAMPLE } from './docs-go.ts';
import { RUST_WRITE_SAMPLE } from './docs-rust.ts';
import { PACKAGE_NAME } from './site.ts';

/** The heading of the write profile section on /docs and in each README's usage block. */
export const WRITE_HEADING = sectionTitle('write');

/** A runnable write profile example per language. A test runs both. */
export const WRITE_SAMPLE: PerLang<CodeSample> = {
  js: {
    code: `import { readRows, writePrompt } from "${PACKAGE_NAME}";

/** @type {import("${PACKAGE_NAME}").WriteColumn[]} */
const columns = [
  { path: "id", type: "string" },
  { path: "qty", type: "number" },
  { path: "address.city", type: "string" },
];

// Send this as the system message. The source text goes in the user message.
const prompt = writePrompt(columns);

// A model answer: one row per record, then END_ROWS. The second record has no city.
const answer = "a1\\t2\\tLisbon\\nb2\\t5\\t\\nEND_ROWS";

console.log(JSON.stringify(readRows(answer, columns)));`,
    output: '[{"id":"a1","qty":2,"address":{"city":"Lisbon"}},{"id":"b2","qty":5}]',
  },
  py: {
    code: `from terset import WriteColumn, read_rows, write_prompt

columns: list[WriteColumn] = [
    {"path": "id", "type": "string"},
    {"path": "qty", "type": "number"},
    {"path": "address.city", "type": "string"},
]

# Send this as the system message. The source text goes in the user message.
prompt = write_prompt(columns)

# A model answer: one row per record, then END_ROWS. The second record has no city.
answer = "a1\\t2\\tLisbon\\nb2\\t5\\t\\nEND_ROWS"

print(read_rows(answer, columns))`,
    output: "[{'id': 'a1', 'qty': 2, 'address': {'city': 'Lisbon'}}, {'id': 'b2', 'qty': 5}]",
  },
  rs: RUST_WRITE_SAMPLE,
  go: GO_WRITE_SAMPLE,
};

/** What the write profile is and how to call it, before the example. */
export function writeIntro(lang: DocLang): string {
  const name = NAMES[lang];
  const opts = lang === 'go' ? ', nil' : '';
  return `Terset is for a model to read. When a model must write records, use the write profile. \`${name.writePrompt}(columns${opts})\` gives the instructions and a header for the columns you choose. Send it as the system message. The model answers with one tab-separated row per record and an \`END_ROWS\` line. \`${name.readRows}(answer, columns${opts})\` checks the answer and gives back typed records.`;
}

/**
 * What the write profile covers, what it does not and its errors. The READMEs
 * add the measured result from write-profile.ts, which reads the published run
 * output3-2026-12-01. /docs and docs.md leave it out, because the served docs
 * name no model vendor.
 */
export function writeNotes(lang: DocLang): readonly string[] {
  const name = NAMES[lang];
  return [
    '**What it covers.** Flat records and one level of nested objects, such as `address.city`. Each column holds text, a number, or true or false. A record can leave any field out.',
    '**What it does not cover.** Lists inside records, keyed maps, deeper nesting and columns that change type. Ask the model for JSON for those. Do not ask a model to write full Terset tables. In one earlier run on 2026-11-30, the standard decoder read only 41 to 45 of 60 model-written tables exactly. The decoder is strict on purpose. It accepts one exact text for each value, so broken structure, such as a wrong row or cell count, fails to decode. A changed cell that is still valid decodes without an error. The write profile is the part built for model output.',
    `**Errors.** \`${name.readRows}\` ${lang === 'js' ? 'throws' : lang === 'py' ? 'raises' : 'returns'} \`${name.answerError}\` on any answer that breaks the rules, such as a missing \`END_ROWS\` line or a cell that does not fit its type.`,
  ];
}
