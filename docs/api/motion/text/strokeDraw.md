`strokeDraw(el, options?)` draws the outlines of the letters as if with a pen, and then fills them in. It replaces the
text with an SVG copy of itself for the duration of the animation, which is how it can animate the stroke.

## When to use

- A signature-style or logo-reveal heading, large type, one line or a few: **strokeDraw**.
- Per-character entrances: **rise**, **pop**. A line drawn under or through text: **underline**, **strike**.
- Long paragraphs: not suited (see below). Text that wraps works, one line at a time.

## How it works

`strokeDraw` splits the text, measures the visible box once (layout is read before anything is changed), and replaces
the visual copy of **each line** with an `<svg>` of that line's width and height holding one `<text>` element (an SVG
text does not wrap, so every line is its own drawing and wrapped text keeps its lines). Each `<text>` gets
`stroke-width: 1`, the stroke and fill colour (`color` option, default `currentColor`), and a dash pattern much
longer than the text. It animates `stroke-dashoffset` so the outline appears to be drawn, hold, and then the
`fill-opacity` rises from 0 to 1 over the last 30% of the time. Defaults: 2200 ms, `"in-out"` easing, `by: "line"`.
Screen readers are unaffected: the hidden accessible copy of the text stays. At the end the plain text returns
(`keep` false); `{ out: true }` plays it backwards.

Options: `color` and the shared `TextOptions` (`duration`, `easing`, `delay`, `out`, `essential`). Each line is drawn
by its own SVG, so `delay`, `stagger` and `from` set when each line starts: with the default `by: "line"` the lines are
drawn one after another. It returns a
`TextAnimation`. With reduced motion it jumps to the filled state.

## Example

```ts
import { strokeDraw } from "march/motion/text";

const logo = document.querySelector<HTMLElement>(".logo-word")!;
// The effect inherits the font from the element, so size it in CSS first
logo.style.fontSize = "64px";

strokeDraw(logo, { color: "#6366f1", duration: 2800 });
```

## Common mistakes

- Using it on a long paragraph: every line is its own SVG, so many lines mean many drawings (and a long wait if they
  start one after another). Keep it to a heading, or lower `stagger`.
- Heavy font weights: the stroke is 1px, so the outline is thin on bold fonts and looks like a plain fade.
