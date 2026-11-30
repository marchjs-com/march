`rainbow(el, options?)` cycles the colour of each character through the hues of the rainbow, offset from one
character to the next so the colours roll along the text like a moving spectrum. It is a loop.

## When to use

- A playful, festive or "creative tool" heading, a game title, an easter egg: **rainbow**.
- A single moving highlight on your own text colour: **shimmer**. A gradient band that sweeps once: **gradientSweep**.
- Brand-coloured text that must stay in its colour: do not use it, it overrides `color`.

## How it works

The text is split into characters. Each animates `color` through six stops: `hsl(0 85% 55%)` (red),
`hsl(60 85% 45%)` (yellow), `hsl(120 70% 40%)` (green), `hsl(200 85% 50%)` (blue), `hsl(280 75% 58%)` (violet) and
back to red. Defaults: `iterations: Infinity`, 2400 ms per cycle, easing `"linear"` and a 90 ms stagger, so
neighbouring characters are at different hues. The colours are fixed values and do not read your theme; `color` is
animated through the Web Animations engine, so the browser repaints the text each frame (heavier than a transform
effect, fine for a heading). It runs until `stop()`, which restores the plain text and its original colour.

Pass the shared `TextOptions` to change `duration` (speed), `stagger` (how much the hue shifts along the line, `0`
makes the whole text change together), `by: "word"` or `from`. Loops pause off screen and with "pause all"; with
reduced motion they stay still. It returns a `TextAnimation`.

## Example

```ts
import { rainbow } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".party-title")!;

// A slower, wider spectrum
const a = rainbow(title, { duration: 4000, stagger: 150 });

// Stop it on pointer leave
title.addEventListener("pointerleave", () => a.stop(), { once: true });
```

## Common mistakes

- Using it on text that must meet a contrast ratio: hues like yellow on white fail contrast. Use it for decoration.
- Combining it with `shimmer` or `gradientSweep` on the same element: the newer effect stops the older one.
