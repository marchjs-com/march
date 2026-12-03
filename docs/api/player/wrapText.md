`wrapText(measure, text, max)` breaks a text into lines no wider than `max`, using a function that measures a string. It is the line breaker of the lyric card's canvas drawing, and works with anything that can measure: `ctx.measureText`, a monospace character count, a DOM probe.

## When to use

- Drawing text on a canvas, where the browser does not wrap for you.
- Fitting a quote to a fixed width before exporting an image.
- Not for the LED font: the LED components have their own `wrapText` in `march/led` that counts columns.

## Parameters

- `measure`: a function from a string to its width, in the same unit as `max`.
- `text`: the text; runs of white space (including line breaks) count as one space.
- `max`: the widest allowed line.

## Returns

A `string[]` of lines. Words are added to a line while it still fits. A word that does not fit on an empty line by itself is cut into pieces by character (code point), so even a very long word cannot overflow. An empty text gives `[]`.

## Example

```tsx
import { wrapText } from "march/player";

const ctx = document.createElement("canvas").getContext("2d")!;
ctx.font = "48px system-ui";

const lines = wrapText((s) => ctx.measureText(s).width, "A long line of a song that must fit the card", 600);
lines.forEach((l, i) => ctx.fillText(l, 60, 120 + i * 64));

// a simple character-count measure works too
wrapText((s) => s.length, "one two three four", 9); // ["one two", "three", "four"]
```

## Common mistakes

- Measuring with a different font than you draw with: set `ctx.font` before creating the `measure` function.
- Expecting hyphenation: words are cut only when one alone is wider than `max`.
