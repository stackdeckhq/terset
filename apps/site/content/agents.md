# Terset for agents

Terset writes a list of JSON records as one table, so a prompt carries the same data in fewer tokens. `decode` gives the exact JSON back. {{VERDICT}}

## Install and use

{{INSTALL}}

```js
{{USAGE}}
```

```python
{{PYUSAGE}}
```

Send the rules right before the data. Answers: writePrompt, readRows. A shared system prompt takes `RULES`, which skips child tables:

```text
{{RULES}}
```

## How to read it

Tables start with `key[N]:` or `key{N}:`, or `[N]` for a root array. `N` counts rows. Read `a/b: 1` as `{"a":{"b":1}}`. A `field[]` column uses a shared child header.

{{EXAMPLE:users}}

## When to keep something else

{{NOT}}

## The numbers

{{NUMBERS}}
- {{BENCH}}

## Limits

- The root must be an object or an array.
- A numeric `-0` and nesting deeper than 500 levels are explicit errors.

{{RELEASE}}.

More: https://terset.dev/docs.md (API), https://terset.dev/spec.md (every rule), https://terset.dev/benchmark.md (method and counts).
