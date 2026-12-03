## Summary

<!-- Explain the motivation and problem being solved. Link the relevant issue or discussion. -->

## Changes

<!-- Concise, grouped summary of what changed across packages, spec, conformance, and site. -->

## Token & Performance Impact

<!-- Include measured before/after token counts (o200k_base or provider) and latency when applicable. -->

## Verification

<!-- List exact commands run and observed results. "Tests pass" alone is not enough. -->

## Checklist

- [ ] Scope is focused and commits are atomic and well-structured.
- [ ] Round-trip, token-count, or bug fixes include automated tests (JS + Python parity where applicable).
- [ ] Format changes update `packages/terset/SPEC.md`, `conformance/`, and `CHANGELOG.md`.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm --dir packages/terset test`, and `pnpm test:py` pass.
