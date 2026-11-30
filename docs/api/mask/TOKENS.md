`TOKENS` is the table of characters a pattern mask understands out of the box. Each entry says which characters a slot
accepts and, optionally, how an accepted character is rewritten. It is a plain object, so you can read it, but app code
extends it per mask through `pattern(…, { tokens })` instead of mutating it.

| Token | Slot takes | Rewrite |
| --- | --- | --- |
| `9` | a digit `0`–`9` | none |
| `a` | any letter (any alphabet) | none |
| `A` | any letter | capitals in the field's locale (`i` → `İ` in Turkish) |
| `*` | any letter or digit | none |

## When to use

- Reading it to know what a pattern letter means, or to reuse a token when you build a bigger one.
- Giving a pattern your own tokens: `pattern("##-##", { tokens: { "#": { test: /[0-9a-f]/i } } })`. Your tokens are
  merged over `TOKENS`, so you can add letters or replace one of the four for that mask only.

## Shape of a token

A `MaskToken` has `test` (a RegExp tested on one character, or a function of it), an optional `transform(ch, locale)`
and an optional `placeholder` (what an empty slot shows; the mask's `slotChar`, `"_"` by default, otherwise).

## Example

```ts
import { pattern, TOKENS } from "march/mask";

// A hex colour: "H" accepts a hex digit and writes it in capitals; "\\#" is a literal "#".
const hex = pattern("\\#HHHHHH", {
  tokens: { H: { test: /^[0-9a-f]$/i, transform: (c) => c.toUpperCase() } },
});
hex.format("ff8800").text;   // "#FF8800"

// Reuse a built-in test inside a new token:
const letters = { ...TOKENS["a"]!, placeholder: "·" };
```

## Common mistakes

- Mutating `TOKENS` globally: every mask in the app changes. Pass `tokens` to the one pattern instead.
- Forgetting that the test receives exactly one character: anchor it (`/^[0-9a-f]$/i`) or a longer match may pass.
- Using a character as both a token and a literal: escape the literal with a backslash (`\\#` in a string).
