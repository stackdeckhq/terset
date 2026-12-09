# Rules for agents working in this repo

1. **One current version.** `DEFAULT_FORMAT` (1.7) and `PACKAGE_VERSION` (0.10.0) in `apps/site/src/data/versions.ts` and `apps/site/src/data/site.ts` are the single source of truth. Every page, README and generated file reads them. Never type a format or package version by hand.
2. **Older formats stay in their place.** Formats before the default appear only in `SPEC.md`, the Versions table on `/format`, the pin note on `/docs`, `CHANGELOG.md` and `bench/published/`. No page, README or generated guide shows a run, table or count in an older format. `bench/published/` is the archive: never edit or delete it.
3. **No filler folds.** Do not hide prose in `<details>` accordions. Lead with the answer and cut the rest. A fold is fine only for a long table or code that a reader opens on purpose. `pnpm check:format` caps folds per page.
4. **No em or en dashes.** Use periods, commas, colons or parentheses instead, in code, copy and docs.

Run `pnpm gate` before you call a change done. It regenerates the docs, then runs the type check, lint, tests, build and the current-format check.
