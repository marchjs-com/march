`bezierCss(b)` turns the four numbers of a cubic-bezier easing, `[x1, y1, x2, y2]`, into the CSS string
`cubic-bezier(x1, y1, x2, y2)`. It is the writing half of the pair used by **EasingCurveEditor**; `parseBezier` is the
reading half. Use it when you keep a curve as numbers (from your own editor, a design token file or a calculation) and
need a value for CSS `transition-timing-function`, `animate()` or `defineEasing`.

## Parameters

- `b` — a `Bezier` tuple `[x1, y1, x2, y2]`. The numbers are written as given apart from rounding; nothing is
  clamped. Keep x1 and x2 within 0–1 yourself, as CSS requires.

## Returns

A string in compact form: each number rounded to three decimals, the leading zero dropped (`0.34` → `.34`,
`-0.5` → `-.5`), whole numbers without decimals, and `", "` between them. For example `[0.25, 0.1, 0.25, 1]` gives
`"cubic-bezier(.25, .1, .25, 1)"`. This is exactly the format EasingCurveEditor writes into its `value`, so values from
both sources compare equal as strings.

## Example

```ts
import { bezierCss, parseBezier, EASING_PRESETS } from "march/ui";
import { animate } from "march/motion";

// a slightly softer version of the engine's "out" curve
const out = EASING_PRESETS.find((p) => p.name === "out")!.value;   // [0.33, 1, 0.68, 1]
const soft = bezierCss([out[0], out[1] * 0.9, out[2], out[3]]);  // "cubic-bezier(.33, .9, .68, 1)"

const panel = document.querySelector(".panel") as HTMLElement;
animate(panel, { opacity: [0, 1] }, { duration: 300, easing: soft });
panel.style.transition = `transform 250ms ${soft}`;

// round trip: the same numbers come back
parseBezier(soft); // [0.33, 0.9, 0.68, 1]
```

## Common mistakes

- Expecting more than three decimals: `0.12345` is written as `.123`. That is finer than the eye can see in motion.
- Passing x values outside 0–1: the string is produced, but browsers reject such a `cubic-bezier()` in CSS. Use
  `parseBezier` (which clamps x) or clamp yourself first.
- Building the string by hand with template literals: spacing and zero handling then differ from what the editor
  writes, and equal curves no longer compare equal.
