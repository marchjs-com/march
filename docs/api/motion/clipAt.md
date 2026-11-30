`clipAt(p, options)` returns the CSS `clip-path` value of a reveal at one moment: `p = 0` is fully hidden, `p = 1` is
fully shown, anything between is partly open. It is the pure function behind `clipReveal` and the page transitions
(`circle`, `curtain`, `blinds`, `wipe`, `morphPage`). Use it when you need the shape yourself: to draw one frame, to
build your own keyframes, or to drive a reveal from scroll position or a slider.

## When to use

- Reveal an element with a ready animation: **clipReveal**.
- The two keyframes of a reveal, to pass to `animate` or put into your own CSS: **clipFrames**.
- A single clip-path string for a given progress (a scrubbed reveal, a preview, a test): **clipAt**.

## How it works

`clipAt` only builds a string; it touches nothing and has no state. The shape is chosen with `options.shape`:

- `"circle"` (default): a circle at `origin` (default `{ x: 50, y: 50 }`, in percent of the element). The radius at
  `p = 1` reaches the farthest corner plus a small margin, so the element is completely shown.
- `"diamond"`: a diamond around `origin` that grows until it covers the element.
- `"curtain"`: `inset(...)` that opens from the vertical centre to both sides.
- `"blinds"`: `count` strips (default 6), horizontal bands by default or vertical columns with `vertical: true`; every
  strip opens from its start edge, all together.
- `"inset"`: a rounded rectangle that grows from the centre; `radius` sets the corner radius (default `"12px"`).
- `"wipe"`: a straight edge moving across. `from` is the side it starts from: `"start"` (default), `"end"`, `"top"` or
  `"bottom"`. `"start"` and `"end"` follow the text direction: pass `rtl: true` to mirror them.

All shapes of one kind keep the same number of points, so the browser can interpolate between `clipAt(0)` and
`clipAt(1)` without any JavaScript.

## Parameters and returns

- `p` (number): progress from 0 to 1. Values outside the range extrapolate the same formula; keep to 0..1.
- `options` (`ClipOptions`): `shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`.
- Returns a string for `clip-path`, for example `"circle(75.18% at 20% 80%)"`.

## Example

```ts
import { clipAt } from "march/motion";

// Scrub a reveal with a range slider: 0 = hidden, 100 = shown
slider.addEventListener("input", () => {
  const p = Number(slider.value) / 100;
  card.style.clipPath = clipAt(p, { shape: "circle", origin: { x: 20, y: 80 } });
});
```

## Common mistakes

- Expecting `clipAt` to read the element's direction: it does not; pass `rtl` yourself (`clipReveal` reads it for you).
- Mixing shapes between the two ends of a hand-made animation (`circle` at 0, `inset` at 1): the browser cannot
  interpolate different shapes.
- Using the string on an element without `overflow` considerations: the clip also hides box shadows and outlines.
