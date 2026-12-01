// The write profile: a model writes rows under columns the code supplies.
// /docs, docs.md and the READMEs all render it from here.
import { NAMES, sectionTitle } from './docs.ts';
import type { CodeSample, DocLang, PerLang } from './docs.ts';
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
};

/** What the write profile is and how to call it, before the example. */
export function writeIntro(lang: DocLang): string {
  const name = NAMES[lang];
  return `Terset is for a model to read. When a model must write records, use the write profile. \`${name.writePrompt}(columns)\` gives the instructions and a header for the columns you choose. Send it as the system message. The model answers with one tab-separated row per record and an \`END_ROWS\` line. \`${name.readRows}(answer, columns)\` checks the answer and gives back typed records. Added in 0.8.0.`;
}

/**
 * Output tokens from run output3-2026-12-01, copied from its report. Every arm
 * got all 60 tasks exactly right on both models. The run files are not in bench/published/.
 */
const WRITE_RUN = {
  date: '2026-12-01',
  tasks: 60,
  models: [
    { label: 'Claude Opus 5.5', json: 82_559, toon: 69_982, profile: 43_579 },
    { label: 'GPT 6.2 Sol', json: 57_547, toon: 49_281, profile: 30_784 },
  ],
} as const;

/** "47.2%": how much smaller `value` is than `base`. Throws when it is not smaller. */
function fewerThan(value: number, base: number): string {
  if (value >= base) throw new Error(`Expected ${String(value)} to be under ${String(base)}`);
  return `${(Math.round(((base - value) / base) * 1000) / 10).toFixed(1)}%`;
}

/** The measured write profile result, in plain sentences. */
export const WRITE_RESULT = ((): string => {
  const [first, second] = WRITE_RUN.models;
  return [
    `On ${WRITE_RUN.date}, ${first.label} and ${second.label} each wrote ${String(WRITE_RUN.tasks)} sets of invented records as JSON, TOON and the write profile.`,
    `Every format got all ${String(WRITE_RUN.tasks)} exactly right on both models.`,
    `The write profile used ${fewerThan(first.profile, first.json)} fewer output tokens than JSON and ${fewerThan(first.profile, first.toon)} fewer than TOON on ${first.label}, and ${fewerThan(second.profile, second.json)} and ${fewerThan(second.profile, second.toon)} fewer on ${second.label}.`,
    'This is one run on synthetic records, with six record shapes and 5 to 100 records per set.',
  ].join(' ');
})();

/**
 * What the write profile covers, what it does not and its errors. The READMEs
 * add WRITE_RESULT. /docs and docs.md leave it out, because the served docs
 * name no model vendor.
 */
export function writeNotes(lang: DocLang): readonly string[] {
  const name = NAMES[lang];
  return [
    '**What it covers.** Flat records and one level of nested objects, such as `address.city`. Each column holds text, a number, or true or false. A record can leave any field out.',
    '**What it does not cover.** Lists inside records, keyed maps, deeper nesting and columns that change type. Ask the model for JSON for those. Do not ask a model to write full Terset tables. In one earlier run on 2026-11-30, the standard decoder read only 41 to 45 of 60 model-written tables exactly.',
    `**Errors.** \`${name.readRows}\` ${lang === 'js' ? 'throws' : 'raises'} \`${name.answerError}\` on any answer that breaks the rules, such as a missing \`END_ROWS\` line or a cell that does not fit its type.`,
  ];
}
