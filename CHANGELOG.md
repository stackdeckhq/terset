# Changelog

## 0.11.1

- Refreshed the npm, PyPI and crates.io package READMEs and bundled `SKILL.md` files with the Format 1.7 medium-effort benchmark runs for Claude Opus 5.5, Claude Sonnet 5.5 and Claude Haiku 5.5.
- No code, API or wire-format changes from 0.11.0.

## 0.11.0

- Added `staticRules` and `static_rules` for cached prompts in JavaScript, Python and Rust. The CLI accepts `--static-rules`, `--profile` and `--format`.
- Added an MCP client and server recipe that verifies reservation IDs locally. Documented incremental log appends and how to stage provisional rows until streaming validation finishes.
- Added `EncodeProfile` (`"compact"` and `"readable"`) in JavaScript, Python and Rust. The default `"compact"` keeps Format 1.7 output unchanged. Choose `"readable"` (Format 1.5 plain and child tables) when a model struggles with compressed tables, or pin a specific `format` for older decoders. Decoding and fitted rules are unchanged.
- Added a Node.js CLI (`npx @stackdeck/terset`) to encode JSON from files or stdin, include prompt rules with `--rules`, and decode raw Terset with `-d`.
- Added an MCP TypeScript SDK v2 recipe for a warehouse inventory tool that returns Terset in one text block.

## 0.10.0

- JavaScript, Python, and Rust write format 1.7 by default and read formats 1.0 through 1.7 automatically. Pass `format: "1.6"` in JavaScript, `format="1.6"` in Python, or `FormatVersion::V1_6` in Rust to pin 1.6 output (or `"1.5"` through `"1.0"` for earlier versions). Format 1.7 adds inline bare framing for nested objects and lists, packed ISO-8601 digit columns (`col@mask`), a document dictionary (`@dict [...]` with base-36 `^0` to `^z` references), majority-only column defaults (at least 60% and 3 rows across root and child tables), and token-aware candidate selection.
- Added append-only Terset Log and single-pass row streaming across JavaScript (`createLog`, `appendLog`, `sliceLog`, `readLog`, `logRulesFor`, `formatLogRow`, `encodeRowsStream`, `encodeRowsAsyncStream`), Python (`create_log`, `append_log`, `slice_log`, `read_log`, `log_rules_for`, `format_log_row`, `encode_rows_stream`), and Rust, backed by the shared `conformance/log/` suite (54 cases and 136 exact-code rejections) with zero new default runtime dependencies.
- Froze Format 1.7 and documented the inherited Format 1.6 compact-column algorithm in `packages/terset/SPEC.md` alongside `conformance/1.7/` (44 cases and 42 rejections), verified byte-for-byte across JavaScript, Python, and Rust. Fixed six Format 1.6 compact-column and child-table header edge cases across all three implementations (quoted comma sequence starts, template defaults with `*`, defaults starting with `=`, trailing `name=value` collisions, quoted `=` child headers, and nullable nested columns with break rows).
- Offline `o200k_base` counts on format 1.7 cut total tokens across the 11 headline benchmark cases to 27,742 (-52.8% vs compact JSON with zero losses, -39.8% vs TOON winning 11/11, -13.5% vs 1.6), accuracy datasets to 17,868 (-10.7% vs 1.6), healthcare datasets to 10,925 (-17.7% vs 1.6), NWS Weather Gridpoint + USGS Earthquakes to 36,313 (-4.7% vs 1.6), and mixed-rows to 3,285 (-10.0% vs 1.6).
- The gzipped Terset encode bundle measures 16,651 bytes and encode plus decode measures 16,812 bytes.

## 0.9.0

- JavaScript and Python write format 1.6 by default and read formats 1.0 through 1.6 automatically. Pass `format: "1.5"` (or `"1.4"` through `"1.0"`) to pin an earlier format. Format 1.6 adds constant column hoisting (`col==val`), arithmetic and ISO-8601 UTC timestamp sequences (`col+=start[,step]`), 1-slot and 2-slot string templates (`col~pre*suf`, `col~pre*mid*suf`, `col~*`, `col~pre*suf=def`), dominant-value defaults (`col=val`), nullable and sparse nested object flattening (`a?.b`), and trailing empty cell trimming when the document saves at least 32 UTF-8 bytes over 1.5.
- The write profile (`writePrompt`/`readRows` and `write_prompt`/`read_rows`) adds optional `compact` mode (`trimTrailingTabs`, `shortBooleans`, `endLine`), per-column `default`, `prefix`, `suffix`, and `nullable` options, and incremental streaming readers (`readRowsStream` in JavaScript, `iter_rows` in Python) while keeping v1 defaults unchanged.
- Both encoders and decoders replace per-cell UTF-8 allocations with zero-allocation byte counting, fast scalar paths, and single-pass canonical validation.
- Offline `o200k_base` counts on format 1.6 cut total tokens across the 11 benchmark cases by 45.5% vs compact JSON and 30.4% vs TOON (winning all 11 cases), NWS Weather Gridpoint by 61.5% vs JSON (-54.4% vs 1.5), and USGS Earthquakes by 54.7% vs JSON (-34.9% vs 1.5). Saved live LLM accuracy runs remain labeled as format 1.5 until re-run on 1.6.
- The gzipped Terset encode bundle measures 9,221 bytes and encode plus decode measures 13,443 bytes.
- Added the official Rust crate (`terset` `0.9.0` in `packages/terset-rs`) with zero runtime dependencies in its default configuration, optional `serde` feature (`serde_json::Value` and `Serialize`/`Deserialize` helpers), Format 1.6 default encoding, strict canonical decoding across formats 1.0 through 1.6, `rules_for`/`RULES`, and Write Profile v1 and v2 (`write_prompt`, `read_rows`, streaming `iter_rows`). Verified for byte-for-byte parity with JavaScript and Python across all shared conformance suites, real benchmark datasets, and seeded fuzz tests.

## 0.8.1

- Both Terset packages ship `SKILL.md` for offline use. In JavaScript it is at `node_modules/@stackdeck/terset/SKILL.md`. In Python, find it with `importlib.resources.files("terset") / "SKILL.md"`.
- The agent prompt on terset.dev tells an agent to install the package and read the bundled `SKILL.md`. Before, it pointed at a hosted file.
- The format did not change. Encoded text is the same as in 0.8.0.

## 0.8.0

- JavaScript and Python add the write profile for records a model writes. `writePrompt(columns)` builds the instructions and the header. `readRows(answer, columns)` checks the answer and returns typed records. In Python they are `write_prompt` and `read_rows`. Both packages export a `WriteColumn` type for the columns.
- The write profile covers flat records and one level of nested objects, with text, number and boolean columns. For lists inside records, keyed maps, deeper nesting and columns that change type, ask the model for JSON.
- `encode`, `decode`, `rulesFor` and `RULES` are unchanged. Both packages still write format 1.5 by default and read formats 1.0 through 1.5. Encoded text matches 0.7.1 byte for byte.
- In one run on synthetic records on 2026-12-01, Claude Opus 5.5 and GPT 6.2 Sol got all 60 tasks exactly right in JSON, TOON and the write profile, and the write profile used 46.5% to 47.2% fewer output tokens than JSON and 37.5% to 37.7% fewer than TOON.
- The write profile is not in the measured bundles. The gzipped Terset encode bundle measures 5,428 bytes, up from 5,427 in 0.7.1. The encode and decode bundle stays at 7,990 bytes.

## 0.7.1

- The JavaScript encoder accepts plain objects created in another JavaScript context, such as a `vm` sandbox or another window. Before, it rejected them.
- The JavaScript encoder rejects an object or array that has a `toJSON` method. Before, the method's result could replace the data in the output. A data key named `toJSON` still works.
- The Python docs say that `encode` takes only built-in `dict` and `list` values. The behavior did not change.
- The READMEs lead with what Terset is, the install line and the two calls.
- The format did not change. Encoded text is the same as in 0.7.0.
- The gzipped Terset encode bundle grew from 5,417 to 5,427 bytes. The encode and decode bundle grew from 7,981 to 7,990 bytes.

## 0.7.0

- JavaScript and Python write format 1.5 by default. List and keyed tables can now share child headers for lists inside their rows. The encoder uses child tables when they save at least 256 bytes across the document. Text without child tables matches 1.4 byte for byte.
- Both packages read formats 1.0 through 1.5. Decoders older than 0.7.0 reject text that uses child tables. Pass `format: "1.4"` in JavaScript or `format="1.4"` in Python when a reader is still on an older version.
- New benchmark runs and offline counts use 1.5. Saved runs keep the format they used.
- The gzipped Terset encode bundle grew from 4,179 to 5,417 bytes. The encode and decode bundle grew from 5,923 to 7,981 bytes.

## 0.6.0

- JavaScript and Python write format 1.4 by default. Sparse break rows in wide list tables can list every field as `name=value`. A table drops columns used only by breaks if each break still has fewer cells than the header. After the first column, filled cells carry their column name if a break shares the column or every filled positional cell in it holds a number. Both kinds of labels use the same fitted rule. Text with a break row always includes "Empty cells mean absent.", even when no cell is empty.
- Both packages read formats 1.0 through 1.4. Version 0.5.0 and older decoders reject 1.4 text that contains named break rows. All other text is byte-for-byte unchanged from 1.3. Pin `format: "1.3"` in JavaScript or `format="1.3"` in Python for compatibility.
- The site converter and offline counts use 1.4. Published model runs keep their original formats.

## 0.5.0

- JavaScript and Python write format 1.3 by default. Tables can keep sparse columns and expand nested columns across rows that lack the object.
- Both packages read formats 1.0 through 1.3. A 0.4.0 decoder cannot read 1.3 text that uses the new forms. Pass `format: "1.2"` in JavaScript or `format="1.2"` in Python to pin the old output.
- The site converter and offline counts use 1.3. Published model runs keep their original formats.

## 0.4.0

- JavaScript and Python now write format 1.2 by default. They use path entries such as `a/b: 1` only when the whole document saves at least 256 UTF-8 bytes over format 1.1.
- Both packages still read formats 1.0 and 1.1. Pass the format explicitly to write either older version.
- The site converter and offline counts use 1.2. Published model runs keep the format they used.

## Earlier releases

Releases before 0.4.0 are in the git tags, from v0.2.0 to v0.3.1.
