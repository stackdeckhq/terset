# Terset for agents

Terset packs JSON records into one table to save prompt or MCP tokens. `decode` restores the JSON. {{VERDICT}}

## Packages

{{INSTALL}}

```js
{{USAGE}}
```

```python
{{PYUSAGE}}
```

Send `rulesFor(text)` per result or cache `staticRules()` (`static_rules`) with matching options. Legacy `RULES`:

```text
{{RULES}}
```

Model output: `writePrompt`, `readRows` (`WritePrompt`, `ReadRows` in Go). Other shapes: JSON.

Logs: `createLog`, `appendLog`, `readLog`, `sliceLog` (prefix stays cached).

## How to read it

Tables use `key[N]:`, `key{N}:`, or `[N]` (`N` rows). `a/b: 1` means `{"a":{"b":1}}`. `field[]` uses a shared child header.

{{EXAMPLE:users}}

## When to keep something else

{{NOT}}

## The numbers

{{NUMBERS}}
- {{BENCH}}

## Limits

- The root must be an object or an array. A numeric `-0` and nesting past 500 levels are errors.

{{RELEASE}}.

More: https://terset.dev/docs.md (API), https://terset.dev/spec.md, https://terset.dev/benchmark.md.
