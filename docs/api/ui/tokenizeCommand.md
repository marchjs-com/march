`tokenizeCommand(line)` splits one command line into **words**, the way a shell does, so that quoted text with spaces stays
one word: `deploy "my app" --env=prod` becomes `["deploy", "my app", "--env=prod"]`. `Terminal` calls it on every line; you
use it when you read command lines yourself.

## When to use

- You build a command line of your own (a chat slash command, a search box with `key:"value"` words) and want shell-like
  splitting.
- You test your terminal commands: split the line, then give the words to `parseArgs`.
- If you only need a `Terminal`, you never call it: the terminal does it.

## How it works

The line is read character by character:

- A space or a tab ends a word (several in a row count as one separator, and leading / trailing ones are ignored).
- `"double"` or `'single'` quotes group text; the quotes themselves are removed. The other kind of quote inside is kept as
  an ordinary character (`"it's"` gives `it's`).
- `\` makes the next character literal and is removed: `a\ b` is one word `a b`, and `\"` puts a quote character into the
  word. A trailing `\` with nothing after it is kept as a backslash.
- An **empty quoted string** is a word: `say ""` gives `["say", ""]`.
- An unclosed quote does not fail: the rest of the line becomes part of that word.
- Nothing else is special: no variable expansion, globbing, pipes or `;`.

## Parameters

- `line` (`string`): the typed line.

## Returns

`string[]`: the words, in order (an empty array for a blank line).

## Example

```tsx
import { tokenizeCommand, parseArgs } from "march/ui";

// The same two steps Terminal runs for every line you type.
const words = tokenizeCommand(`deploy "my app" --env=prod -f`);
// -> ["deploy", "my app", "--env=prod", "-f"]

const [name, ...rest] = words;
const parsed = parseArgs(rest, [{ name: "target", required: true }], { env: { type: "string" }, force: { type: "boolean", alias: "f" } });
console.log(name, parsed.args.target, parsed.options.env, parsed.options.force);
// deploy my app prod true
```

## Common mistakes

- Using `line.split(" ")` instead: quoted words with spaces break apart and double spaces make empty words.
- Expecting the quotes to be kept: they are removed; `"a b"` gives `a b`.
- Expecting shell features (variables, wildcards, pipes): there are none.
