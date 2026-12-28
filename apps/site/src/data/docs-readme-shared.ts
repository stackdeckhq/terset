// Shared generated README blocks for "How it works", the root Rust and Go overviews,
// and the synced benchmark/agent block in packages/terset-rs/README.md.
import { ACCURACY, accuracyComparison, accuracyOverlapLine, accuracyRunsFooter, packedDataLine, tokenSavingLine } from './accuracy.ts';
import { LAST_LINE_README_NOTE, hasLastLineScores } from './accuracy-last-line.ts';
import { GO_INSTALL, GO_QUICK_START } from './docs-go.ts';
import { FORMAT_LINE, quickStartCommand } from './docs.ts';
import { CRATE_NAME, CRATES_URL, DOCS_RS_URL, GO_MODULE_PATH, GO_PKG_URL, GO_REPO_URL, PACKAGED_SKILL, SITE_URL } from './site.ts';
import { ARCHIVE_NOTE, DEFAULT_FORMAT, FROZEN_FORMAT, isCurrentFormat } from './versions.ts';

/** Bullet list for "## How it works" across root, JS and Python READMEs. */
export function howItWorks(id: 'root' | 'js' | 'py'): string {
  const specLink = id === 'root' ? '[SPEC.md](./packages/terset/SPEC.md)' : `[terset.dev/format](${SITE_URL}/format)`;
  return [
    '- **Lists become counted tables.** A list of two or more objects becomes a tab-separated header and one row per record. A named list starts with `name[N]:`. A root table starts with `[N]` on its own line.',
    '- **Table size.** Compare a list table\'s header and rows with compact JSON in UTF-8 bytes, then add the count. A tie keeps JSON.',
    '- **Maps can become keyed tables.** An object entry can use `name{N}:`. The first column, `@key`, holds each row\'s key. The complete named block must be shorter than the entry with compact JSON.',
    '- **Missing fields are absent.** An empty cell means absent. A table can also write sparse fields as `name=value` after the columns. Empty text is `""`. Null is `null`.',
    '- **Quotes keep types.** Text that looks like a number, boolean or null is JSON-quoted, so `"42"` stays text and `42` stays a number.',
    '- **The `id` column.** A bare `id` header first in a list table marks string ids, so `007` stays `007`. An unflattened first `id` column in a list table that does not meet the string-id rules is written `"id"` and keeps typed cells. Uniform objects can expand into dotted columns. Keyed tables use ordinary typed cells for `id`.',
    '- **Dotted columns.** Objects with the same ordered keys can become columns such as `address.city`. At least two rows must contain the object. Rows without it leave those cells empty. A literal dotted field name is quoted.',
    '- **Path entries.** A slash separates nested keys, as in `a/b: 1`. The encoder uses paths when the whole document saves at least 256 UTF-8 bytes over writing it without paths.',
    '- **Child tables.** Lists of records inside table rows can share a header. A column such as `items[]` marks a child table. The encoder uses child tables when they save at least 256 UTF-8 bytes.',
    `- **Format ${DEFAULT_FORMAT} encoding.** The default encoder also chooses inline framing, compact ISO-8601 timestamp packing, majority defaults, and document-level \`@dict\` references whenever they lower the estimated token count with rules included.`,
    `- **Counts are checked.** The decoder rejects missing or extra rows. It reads the canonical text for formats ${FROZEN_FORMAT} through ${DEFAULT_FORMAT}.`,
    '- **Where tables go.** Tables can appear at the root, under a field or under a path such as `a/b[3]:`. The encoder keeps key and column order.',
    '',
    `Full rules: ${specLink}.`,
  ].join('\n');
}

export function sessionExamples(id: 'js' | 'py'): string {
  return (id === 'py' ? [
      'Cache `static_rules()` once for default data or `static_rules(profile="readable")` for readable data. Match the encoder options.',
      '',
      '`append_log` validates the full log every call, useful for small or untrusted files. For a trusted growing session, call `read_log` once on load. Retain the columns and options. Each append takes O(1) time relative to prior rows. Add the newline yourself.',
      '',
      '```python',
      'log = read_log(text)',
      'for row in turns:',
      '    file.write(format_log_row(log.columns, row, log.options) + "\\n")',
      '```',
      '',
      '`iter_rows` yields provisional rows. EOF confirms the end marker and any closing code fence. Stage and validate fields locally. Discard the batch on `ValueError` or failed validation.',
      '',
      '```python',
      'staged = [validate(row) for row in iter_rows(chunks, columns)]',
      'commit(staged)',
      '```',
    ] : [
      'Cache `staticRules()` once for default data or `staticRules({ profile: "readable" })` for readable data. Match the encoder options.',
      '',
      '`appendLog` validates the full log every call, useful for small or untrusted files. For a trusted growing session, call `readLog` once on load. Retain the columns and options. Each append takes O(1) time relative to prior rows. Add the newline yourself.',
      '',
      '```js',
      'const { columns, options } = readLog(text);',
      'for (const row of turns) await file.appendFile(formatLogRow(columns, row, options) + "\\n");',
      '```',
      '',
      '`readRowsStream` yields provisional rows. EOF confirms the end marker and any closing code fence. Stage and validate fields locally. Discard the batch on `SyntaxError` or failed validation.',
      '',
      '```js',
      'const staged = [];',
      'for await (const row of readRowsStream(chunks, columns)) staged.push(validate(row));',
      'commit(staged);',
      '```',
    ]).join('\n');
}

export function goReadmeSection(): string {
  return [
    `The official Go module is [\`${GO_MODULE_PATH}\`](${GO_REPO_URL}). ${GO_INSTALL.note}`,
    '```sh',
    `go get ${GO_MODULE_PATH}`,
    '```',
    '',
    `Save this as \`${GO_QUICK_START.filename}\`.`,
    '```go',
    GO_QUICK_START.code,
    '```',
    '```sh',
    quickStartCommand('go'),
    '```',
    '',
    'For a trusted session, call `ReadLog` once. Append each `FormatLogRow` result with a newline. Each append takes O(1) time relative to earlier rows. Treat `RowScanner` rows as provisional until the final error check passes.',
    '',
    `See [pkg.go.dev](${GO_PKG_URL}) for the Go API and [the Go MCP recipe](${SITE_URL}/recipes#mcp-sdk-go) for a tool server.`,
  ].join('\n');
}

/** Root README "## Rust" block, keeping crate links and format-version guidance in sync. */
export function rustReadmeSection(): string {
  return [
    `The official Rust crate is [\`${CRATE_NAME}\`](${CRATES_URL}) (Rust 1.85+, zero runtime dependencies by default, optional \`serde\` feature):`,
    '',
    '```sh',
    `cargo add ${CRATE_NAME}`,
    '```',
    '',
    `See [\`packages/terset-rs/README.md\`](./packages/terset-rs/README.md) and [docs.rs/${CRATE_NAME}](${DOCS_RS_URL}) for usage, \`serde\` integration, streaming \`iter_rows\`, and benchmarks.`,
    '',
    `**Format versions.** ${FORMAT_LINE}`,
  ].join('\n');
}

/** Synced benchmark, accuracy footer, and agent skill block for packages/terset-rs/README.md. */
export function rustBenchmarksBlock(): string {
  const accuracyLines = isCurrentFormat(ACCURACY.tersetFormat)
    ? [
        tokenSavingLine(ACCURACY),
        accuracyComparison(ACCURACY),
        ...(packedDataLine(ACCURACY) ? [packedDataLine(ACCURACY) as string] : []),
        accuracyOverlapLine(ACCURACY),
        accuracyRunsFooter(ACCURACY),
        ...(hasLastLineScores(ACCURACY) ? [LAST_LINE_README_NOTE] : []),
      ]
    : [];
  return [
    ...accuracyLines,
    ARCHIVE_NOTE,
    [
      `- **Full token counts and answer accuracy:** [terset.dev/benchmark](${SITE_URL}/benchmark)`,
      `- **Other official packages:** [JavaScript, Python and Go](${SITE_URL}/docs#install)`,
      `- **Format spec and API docs:** [terset.dev/format](${SITE_URL}/format) and [docs.rs/${CRATE_NAME}](${DOCS_RS_URL})`,
      `- **Agent skill:** This crate ships \`SKILL.md\` at the crate root (\`${PACKAGED_SKILL.rs}\`), synced with [terset.dev/skill/SKILL.md](${SITE_URL}/skill/SKILL.md) and [terset.dev/agents](${SITE_URL}/agents).`,
    ].join('\n'),
  ].join('\n\n');
}
