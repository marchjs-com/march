`parseArgs(words, args?, options?)` reads the **words of a command line against a command's specification**: it checks
types, choices and required values, fills defaults, and returns named arguments and options. `Terminal` uses it before it
runs a command; you use it directly to test commands or to build another command line.

## When to use

- You write a command spec for a `Terminal` and want to test how a line is read, without a terminal.
- You build your own command interface (an in-app palette with arguments) and want the same rules.
- Inside a normal `Terminal` command you do not call it: the handler already receives the result as its first argument.

## How it works

The words come from `tokenizeCommand`. Each word is read in this order:

1. **`--`** ends option reading: everything after it is positional, even if it starts with a dash.
2. **Options**: `--name=value`, `--name value`, `--flag` and the short form `-f` (one letter; numbers like `-5` are not
   options). A short option is turned into its full name through the spec's `alias`. If the option's spec has a type other
   than boolean and no `=value` was given, the next word is its value. An option without a spec is accepted: it becomes
   `true`, or a string when it has `=value`. If `choices` are set and the value is not one of them, an error is thrown.
   Values are converted by the option's `type`.
3. Everything else is a **positional word**.

Then the positional words are matched with `args` by position. For each `ArgSpec { name, type?, required?, choices?, rest?,
default?, desc? }`: a missing value throws `missing: <name>` when `required`, otherwise takes `default` if there is one;
a value not in `choices` throws `<name> must be one of: a | b`; the value is converted by `type` (`"number"` throws
`"x" is not a number`; `"boolean"` is false for `false`, `0`, `no`, `hayır`, `off` and true otherwise; `"string"`
is the default). An argument with `rest: true` takes **the rest of the line** joined with spaces. Words left over (no
spec for them) go to `rest` in the result.

Option `default` values are set first, so they are there unless a value overrides them. Errors are plain `Error`s with a
readable message (translated through `t`), which `Terminal` prints in red together with the usage line.

## Parameters

- `words` (`readonly string[]`): the words after the command name (usually from `tokenizeCommand`).
- `args` (`ArgSpec[]`, default `[]`): positional arguments in order.
- `options` (`Record<string, OptionSpec>`, default `{}`): by option name; each `{ type?, desc?, alias?, choices?, default? }`.

## Returns

`{ args, options, rest }`: `args` and `options` are objects of the converted values; `rest` is the list of leftover
positional words.

## Example

```tsx
import { tokenizeCommand, parseArgs } from "march/ui";

const spec = {
  args: [{ name: "env", required: true, choices: ["staging", "prod"] }, { name: "count", type: "number" as const, default: 1 }],
  options: { force: { alias: "f", type: "boolean" as const }, tag: { type: "string" as const } },
};

const [, ...words] = tokenizeCommand("deploy prod 3 -f --tag=v2 extra");
const r = parseArgs(words, spec.args, spec.options);
// r.args    -> { env: "prod", count: 3 }
// r.options -> { force: true, tag: "v2" }
// r.rest    -> ["extra"]

try { parseArgs(["dev"], spec.args, spec.options); }
catch (e) { console.log((e as Error).message); } // <env> must be one of: staging | prod
```

## Common mistakes

- Forgetting that an option with `type: "number"` or `"string"` takes the next word: `--tag v2` works, but `--tag --force`
  uses `--force` as the value.
- Expecting `type: "boolean"` to read the next word: booleans never do; `--flag false` is the flag plus a positional `false`.
  Write `--flag=false`.
- Giving `rest: true` to an argument that is not the last: it swallows everything from its position on.
- Expecting unknown options to fail: they are accepted silently; check `options` yourself if you need strictness.
