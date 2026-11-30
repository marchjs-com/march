`decodeEntities()` turns HTML character references in a string into the characters they stand for: `&amp;` into `&`,
`&#39;` into `'`, `&#x1F600;` into an emoji, `&nbsp;` into a space. It is how `parseHtml` reads text and attribute values
without ever giving the string to the browser's HTML parser, which keeps it safe under Trusted Types.

## When to use

- You have text from HTML source (a scraped snippet, a feed title, an attribute value) and want the readable string.
- To put text into the page, set `textContent`; do not decode and then use `innerHTML`.
- For whole HTML documents use `parseHtml`; it decodes for you.

## How it works

It replaces every `&name;`, `&#123;` or `&#x7B;` with its character. The closing semicolon is optional (`&amp` is
decoded too, as browsers do for the legacy names).

- Numeric references are decoded when the code point is valid (1 to 0x10FFFF and not a lone surrogate). An invalid one
  such as `&#0;` becomes the replacement character `�`.
- Named references are decoded from a small table: `amp`, `lt`, `gt`, `quot`, `apos`, `nbsp` (to a normal space), `copy`,
  `reg`, `trade`, `hellip`, `mdash`, `ndash`, curly quotes, `laquo`, `raquo`, `bull`, `middot`, `euro`, `deg`, `times`
  and `shy` (removed). Any other name is left exactly as written, not guessed.
- The result is text, not markup: `&lt;b&gt;` becomes the characters `<b>`, never an element.

## Parameters

- `s` — the string with references.

## Returns

The decoded string.

## Example

```ts
import { decodeEntities } from "march/dom/sanitize";

decodeEntities("Tom &amp; Jerry &#8211; caf&#xe9;");  // "Tom & Jerry – café"
decodeEntities("5 &lt; 6");                            // "5 < 6"
decodeEntities("&unknown; &copy; 2026");               // "&unknown; © 2026"
```

## Common mistakes

- Decoding twice: `&amp;lt;` becomes `&lt;` after one pass, which is correct; a second pass would turn it into `<`.
- Assuming every named reference works: only the common ones above are known.
