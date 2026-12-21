// Writes src/data/static-rules-results.json: staticRules() and rulesFor() sizes for the break-even section.
//
//   pnpm static-rules
//
// Counts staticRules() with default options and with the readable profile, then
// each sample case in src/data/count-cases.json as compact JSON, Terset data
// (encode with default options) and rulesFor(text), all with o200k_base.
// The tokenizer stays in this site script; the library ships none.
// Importing this file writes nothing; only running it does.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encode as tokens } from 'gpt-tokenizer/encoding/o200k_base';
import { StaticRulesFileSchema } from '../src/data/static-rules-schema.ts';
import type { StaticRulesFile } from '../src/data/static-rules-schema.ts';
import { encode, rulesFor, staticRules } from '../src/lib/format.ts';
import { parseNeutralInputs } from './claude-inputs.ts';
import { OUTPUT as CASES_FILE } from './update-cases.ts';

export const OUTPUT = fileURLToPath(new URL('../src/data/static-rules-results.json', import.meta.url));

const count = (text: string): number => tokens(text).length;

export function buildStaticRules(casesText: string): StaticRulesFile {
  return StaticRulesFileSchema.parse({
    tokenizer: 'o200k_base',
    staticRules: { default: count(staticRules()), readable: count(staticRules({ profile: 'readable' })) },
    cases: parseNeutralInputs(casesText).map(({ name, value }) => {
      const text = encode(value);
      return { name, json: count(JSON.stringify(value)), tersetData: count(text), rulesFor: count(rulesFor(text)) };
    }),
  });
}

export function staticRulesText(): string {
  return `${JSON.stringify(buildStaticRules(readFileSync(CASES_FILE, 'utf8')), null, 2)}\n`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(OUTPUT, staticRulesText());
  console.log('Updated the staticRules() and rulesFor() counts from the sample cases.');
}
