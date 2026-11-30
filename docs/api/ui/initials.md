`initials(name)` turns a person's name into the one or two letters an avatar shows: the first letter of the first word
and the first letter of the last word, upper-cased for the active language. It is the same function `Avatar` uses for
its fallback, exported so you can show the same letters elsewhere (a tooltip, a canvas drawing, a generated file name)
and stay consistent with the avatars on the page.

## Parameters

- `name` — anything; it is turned into a string (`null` / `undefined` become an empty string), trimmed and split on
  whitespace.

## Returns

A string:

- two or more words: first letter of the first word + first letter of the last word (`"Ada King Lovelace"` → `"AL"`);
- one word: its first two characters (`"Linus"` → `"LI"`, `"X"` → `"X"`);
- empty or only spaces: `"?"`.

Upper-casing uses `toLocaleUpperCase` with the active March locale (read without tracking), so in Turkish `"ilker"`
becomes `"İL"`, not `"IL"`.

## Example

```ts
import { initials } from "march/ui";

initials("Ada Lovelace");   // "AL"
initials("  grace  ");      // "GR"
initials(null);             // "?"

// the same letters as the avatars, in a plain text badge
const badge = (name: string) => `${initials(name)} · ${name}`;
```

## Common mistakes

- Expecting it to react to a locale change: it is a plain function that reads the locale when called. Call it inside a
  JSX expression or a computed (`{initials($user.name)}`) so it runs again when the name changes.
- Expecting the first letter of every word (`"Ada King Lovelace"` → `"AKL"`): it keeps only the first and the last
  word, so the letters always fit in an avatar.
- Using it to make an accessible name: screen readers need the full name, not the letters.
