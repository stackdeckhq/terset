import { fittedRules, type RuleFeature } from "./cell-syntax.ts";

// Format 1.7 sentences. Each feature pays only for its own sentence, so a
// one-slot template never carries the two-slot wording.
const changed17: Partial<Record<RuleFeature, string>> = {
  nested: "Header a.b is nested field b inside object a, not a field named a.b.",
  templateCol: "col~p*s writes each cell as p+cell+s.",
  defaultCol: "col=v gives blank cells the value v.",
};

const added17: readonly [feature: RuleFeature, sentence: string][] = [
  ["templateMid", "col~p*m*s splits a cell at | and writes p+left+m+right+s."],
  ["iso", "col@mask fills each # in mask with the cell's next digit."],
  ["inline", "Unquoted words in {} and [] are strings; true, false, null and numbers keep their types."],
  ["dict", "@dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^."],
];

const BLANK_WITH_DEFAULT = "Blank cells mean absent, except under col=v, where they mean v.";

/** Every sentence rules17() can write, legacy ones included, with the feature it explains. */
export const sentences17: readonly [feature: RuleFeature, sentence: string][] = [
  ...fittedRules.map(([feature, sentence]): [RuleFeature, string] => [feature, changed17[feature] ?? sentence]),
  ...added17,
  ["empty", BLANK_WITH_DEFAULT],
  ["defaultCol", BLANK_WITH_DEFAULT],
];

/** Fitted rules for Format 1.7 text. */
export function rules17(features: ReadonlySet<RuleFeature>): string {
  const mixedBlank = features.has("empty") && features.has("defaultCol");
  const hasInline = features.has("inline");
  const sentences: string[] = [];
  for (const [feature, sentence] of [...fittedRules, ...added17]) {
    if (!features.has(feature) || (feature === "templateCol" && !features.has("templateOne"))) continue;
    // Strict JSON objects and arrays are valid inline syntax, so the inline rule covers mixed tables too.
    if (hasInline && feature === "json") continue;
    if (mixedBlank && feature === "empty") sentences.push(BLANK_WITH_DEFAULT);
    else if (!(mixedBlank && feature === "defaultCol")) sentences.push(changed17[feature] ?? sentence);
  }
  return sentences.join(" ");
}

export function staticCompactRules(latest: boolean): string {
  const inventory = latest ? [...fittedRules, ...added17] : fittedRules;
  return inventory.flatMap(([feature, sentence]) => {
    if (feature === "defaultCol" || (latest && feature === "json")) return [];
    if (feature === "empty") return ["Blank cells mean absent, except under col=v, where they mean v (or p+v+s under col~p*s=v)."];
    if (feature === "breakRow") return ["A break row whose cells are all name=value lists all its fields by name."];
    if (feature === "dict") return ["In a document starting with @dict, @dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^."];
    return [latest ? changed17[feature] ?? sentence : sentence];
  }).join(" ");
}
