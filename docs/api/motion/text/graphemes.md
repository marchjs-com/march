`graphemes(text)` splits a string into what a person sees as single characters (grapheme clusters), not into UTF-16 units. `"İ"`, `"ğ"`, a flag, an emoji with a skin tone or a family emoji each come out as one item. The text animations use it to split characters; use it in your own code whenever you need to count, slice or loop over visible characters.

## When to use

- Counting, truncating or iterating over the characters a person sees (a name field limit, a typewriter, an avatar initial): **graphemes**.
- Splitting an element's DOM text into animatable parts: **splitText**.
- Plain ASCII where only code units matter: `text.split("")` is enough.

## How it works

- It uses `Intl.Segmenter` with `granularity: "grapheme"` (created once and reused). Where the browser lacks it, it falls back to `Array.from(text)`, which splits by code point: plain text is still right but combined emoji and accents can break.
- It returns a new array of strings and does not change its input. An empty string gives an empty array.
- The family emoji `"👨‍👩‍👧"` has `.length` 8 and `[...text].length` 5, but `graphemes(text).length` is 1.

## Parameters

- `text` — the string to split (`string`).

## Returns

A `string[]` with one item per grapheme cluster, in order. Joining it gives back the input.

## Example

```ts
import { graphemes } from "march/motion/text";

const name = "İğdır 🇹🇷";

// Visible characters, each kept whole
console.log(graphemes(name));          // ["İ", "ğ", "d", "ı", "r", " ", "🇹🇷"]

// An avatar initial that never cuts a character in half
const initial = graphemes(name)[0];

// A length limit that counts what people see
const tooLong = graphemes(name).length > 20;
```

## Common mistakes

- Using `text.slice(0, 1)` for an initial: it can cut an emoji or a combined letter in half and show a broken symbol.
- Calling it on every keystroke and keeping several copies: it is linear in the text length, which is fine, but keep the array if you need it more than once.
