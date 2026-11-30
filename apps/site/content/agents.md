# Terset for agents

{{VERDICT}}

## The numbers

{{NUMBERS}}
- {{BENCH}}

Method and every answer: https://terset.dev/benchmark.md

## When to keep something else

{{NOT}}

## How to use it

{{RELEASE}}.

{{INSTALL}}

```js
{{USAGE}}
```

Send `rulesFor(text)` right before the data. For a shared system prompt, use the full `RULES`:

```text
{{RULES}}
```

## How to read it

Tables start with `key[N]:` or `key{N}:`. `N` counts rows. Read `a/b: 1` as `{"a":{"b":1}}`. A `field[]` column uses a shared child header.

{{EXAMPLE:users}}

A root table starts with `[N]`:

{{EXAMPLE:rows}}

Ask for answers in JSON.

## Limits

- The root must be an object or an array.
- A numeric `-0` and nesting deeper than 500 levels are explicit errors.
