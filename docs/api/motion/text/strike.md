`strike(el, options?)` draws a line through the text, from the start of each line to its end, like crossing out a
price or a finished item. The line stays after the animation, so the result reads as "this is no longer valid".

## When to use

- Crossing out an old price, a completed to-do or a replaced word: **strike**.
- A line under the text: **underline**. A marker-pen background: **highlight**. A band of colour over the text:
  **gradientSweep**.
- A permanent strike-through style that needs no animation: plain CSS `text-decoration: line-through`.

## How it works

The text is split into lines (default `by: "line"`, with one mark per visual line, even when the text wraps). `strike`
sets a one-colour `linear-gradient` as each line's background, positioned at 58% of the line height (about the middle
of the x-height), 0.08em thick, and animates `backgroundSize` from `0% 0.08em` to `100% 0.08em`. No extra element is
added, and the line is drawn along the reading direction (it starts at the right edge in RTL text). Defaults: 700 ms,
`"in-out"` easing, a 160 ms stagger between lines, and `keep: true`: the strike remains after the animation ends and
disappears only on `stop()`. `{ out: true }` plays it backwards, erasing the line.

Options: `color` (any CSS colour, default `currentColor`, so it takes the text's colour), plus the shared `TextOptions`
(`duration`, `stagger`, `easing`, `delay`, `from`, `out`, `essential`). It returns a `TextAnimation`. With reduced
motion the line appears at once.

## Example

```ts
import { strike } from "march/motion/text";

const oldPrice = document.querySelector<HTMLElement>(".old-price")!;

// A red line drawn over 500 ms
const a = strike(oldPrice, { color: "#ef4444", duration: 500 });

// Undo it later
a.stop();
```

## Common mistakes

- Expecting `finished` to mean the mark is gone: with `keep: true` the mark stays; call `stop()` to remove it.
- Using it on text with a background image of its own: the strike is the background of the line, so it replaces it.
