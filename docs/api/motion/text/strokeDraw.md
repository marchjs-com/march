`strokeDraw(el, options?)` draws the outlines of the letters as if with a pen, and then fills them in. It replaces the
text with an SVG copy of itself for the duration of the animation, which is how it can animate the stroke.

## When to use

- A signature-style or logo-reveal heading, one line, large type: **strokeDraw**.
- Per-character entrances: **rise**, **pop**. A line drawn under or through text: **underline**, **strike**.
- Long paragraphs or multi-line text: not suited (see below).

## How it works

`strokeDraw` splits the text, measures the visible box once (layout is read before anything is changed), and replaces
the visual copy with an `<svg>` of that width and height holding one `<text>` element. The `<text>` gets
`stroke-width: 1`, the stroke and fill colour (`color` option, default `currentColor`), and a dash pattern much
longer than the text. It animates `stroke-dashoffset` so the outline appears to be drawn, hold, and then the
`fill-opacity` rises from 0 to 1 over the last 30% of the time. Defaults: 2200 ms, `"in-out"` easing, `by: "line"`.
Screen readers are unaffected: the hidden accessible copy of the text stays. At the end the plain text returns
(`keep` false); `{ out: true }` plays it backwards.

Options: `color` and the shared `TextOptions` (`duration`, `easing`, `delay`, `out`, `essential`). `delay` is the only
timing it adds on top of `duration`: the whole text is one SVG, so `stagger` and `from` have no effect. It returns a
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

- Using it on text that wraps: the SVG is a single line sized to the whole text box, so wrapped text is not laid
  out as it was. Keep it to one line.
- Heavy font weights: the stroke is 1px, so the outline is thin on bold fonts and looks like a plain fade.
