// The encodeWithRules / encode_with_rules entry for /docs and /docs.md.
// Kept in its own module so docs-api.ts stays under the line limit.
import { PACKAGE_NAME } from './site.ts';
import type { JsPyApiEntry } from './docs-api.ts';

const RULES_LINE = 'Tables use tab-separated headers and rows. A leading bare id header marks string IDs.';

export const ENCODE_WITH_RULES_API: JsPyApiEntry = {
  id: 'encode-with-rules',
  name: { js: 'encodeWithRules', py: 'encode_with_rules' },
  summary: 'Encodes a value and returns its rules in one pass. The text matches `encode` with the same options, and the rules match `rulesFor` on that text. It skips the second read that calling `rulesFor` after `encode` does, so use it when you need both.',
  signature: {
    js: 'encodeWithRules(value: JsonRoot, options?: EncodeOptions): EncodedWithRules\ninterface EncodedWithRules { text: string; rules: string }',
    py: 'encode_with_rules(value: JsonInputRoot) -> EncodedWithRules\nencode_with_rules(value: JsonInputRoot, *, profile: EncodeProfile) -> EncodedWithRules\nencode_with_rules(value: JsonInputRoot, *, format: FormatVersion) -> EncodedWithRules\nclass EncodedWithRules(NamedTuple): text: str; rules: str',
  },
  params: {
    js: [
      { name: 'value', type: 'JsonRoot', about: 'A plain JSON object or array, as in `encode`.' },
      { name: 'options', type: 'EncodeOptions', about: 'Choose a profile or pin a format as in `encode`.' },
    ],
    py: [
      { name: 'value', type: 'JsonInputRoot', about: 'A built-in `dict` or `list` of JSON values, as in `encode`.' },
      { name: 'profile or format', type: 'EncodeProfile or FormatVersion', about: 'Keyword only, as in `encode`.' },
    ],
  },
  returns: {
    js: '`EncodedWithRules`: `text` is the canonical Terset text and `rules` holds only the sentences it uses.',
    py: '`EncodedWithRules`: a named tuple of `text` and `rules`, so `text, rules = encode_with_rules(data)` works.',
  },
  errors: {
    js: [{ type: 'TypeError', when: 'The same cases as `encode`.' }],
    py: [{ type: 'TypeError', when: 'The same cases as `encode`.' }],
  },
  jsFence: 'js',
  example: {
    js: {
      code: `import { encode, encodeWithRules } from "${PACKAGE_NAME}";

const rows = [
  { id: "a1", name: "Ada" },
  { id: "b2", name: "Ben" },
];
const { text, rules } = encodeWithRules(rows);
console.log(rules);
console.log(text === encode(rows)); // true`,
      output: `${RULES_LINE}\ntrue`,
    },
    py: {
      code: `from terset import encode, encode_with_rules

rows = [
    {"id": "a1", "name": "Ada"},
    {"id": "b2", "name": "Ben"},
]
text, rules = encode_with_rules(rows)
print(rules)
print(text == encode(rows))  # True`,
      output: `${RULES_LINE}\nTrue`,
    },
  },
  differs: {
    js: 'Returns an object with `text` and `rules`.',
    py: 'Returns a named tuple you can unpack.',
  },
};
