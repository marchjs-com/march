`usageOf(name, args?, options?)` writes the **usage line** of a command from its specification, the short syntax reminder
you see in help texts: `deploy <env> [tag] [--force] [--level=low|high]`. `Terminal` prints it for `help <command>`, when
a command is given wrong arguments, and for a command that only groups sub-commands.

## When to use

- You build your own help screen or error message for commands defined with `ArgSpec` and `OptionSpec`.
- You test that a spec reads the way you intended.
- In a normal `Terminal` you do not call it: the terminal prints it.

## How it works

It returns one string made of the command name, then every argument, then every option, separated by spaces:

- A **required** argument is written `<name>`; an optional one `[name]`. An argument with `rest: true` gets an ellipsis
  inside the brackets: `<files…>` or `[files…]`.
- Each option is written in square brackets as `[--name]`. If it takes a value (its `type` is `"string"` or `"number"`) the
  value is shown: `[--out=string]`, `[--n=number]`; if it has `choices`, those are shown instead: `[--level=low|high]`.
  Boolean options and options without a type are just `[--flag]`.
- The order is the order of `args` and then the keys of `options`. Aliases (`-f`) and descriptions are not part of the
  line; print `desc` yourself when you want it.

## Parameters

- `name` (`string`): the command name (for a sub-command the whole path, for example `"user add"`).
- `args` (`readonly ArgSpec[]`, default `[]`): positional arguments in order.
- `options` (`Record<string, OptionSpec>`, default `{}`): options by name.

## Returns

`string`: the usage line.

## Example

```tsx
import { usageOf } from "march/ui";

const line = usageOf(
  "deploy",
  [{ name: "env", required: true }, { name: "tag" }, { name: "files", rest: true }],
  { force: { alias: "f", type: "boolean" }, level: { type: "string", choices: ["low", "high"] }, out: { type: "string" } },
);
console.log(line);
// deploy <env> [tag] [files…] [--force] [--level=low|high] [--out=string]
```

## Common mistakes

- Expecting the alias or the description in the output: only names, requirement and value hints are written.
- Passing only the command's own name for a sub-command: give the full path (`"user add"`) so the line says how to call it.
- Marking an argument `required: true` and also giving `default`: it is written as required (`<name>`) but the default is only
  used when the value is optional. Choose one.
