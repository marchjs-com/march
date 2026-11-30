`colorScale` turns a number into a CSS colour. You describe the colour ramp once (sequential, diverging, or your own two or
three colours) and the range of your data, and you get back a function `value => color`. Heatmaps, treemaps, choropleth
maps and calendars use it to paint cells by value.

The colours are mixed by the browser with `color-mix(in oklab, …)`, so the ramp follows the theme and light/dark mode
automatically. The result is a CSS string for `fill` or `background`; it is meant to go through the style object, which
keeps it safe under a strict CSP.

## When to use

- Painting marks by value: cells, regions, tiles.
- A fixed set of categories with their own colours: use the categorical tokens (`--m-cat-1`…) instead.

## How it works

`scale` chooses the ramp:

- `"sequential"` (default, also for `null` / `undefined`): from a faint tint of the accent (`--m-chart-lo`, falling back to
  10% of `--m-chart-hi` over the surface) at `lo` to the accent `--m-chart-hi` (falling back to `--m-accent`, then
  `--m-primary`) at `hi`.
- `"diverging"`: `--m-chart-neg` (falls back to `--m-danger`) below the midpoint, a neutral `--m-chart-mid` at it and the
  accent above. The midpoint is `mid` or, when omitted, the middle of `lo` and `hi`. Use it for values that matter relative
  to a centre (change, correlation).
- `[from, to]`: a two-colour ramp. `[neg, mid, pos]`: a three-colour diverging ramp. Each colour is a CSS colour
  (`"#fff"`, `"white"`), a custom property (`"--my-color"`) or a theme token name (`"success"`, `"brand-blue"`; a bare
  word that is not a CSS colour name becomes `var(--m-<name>)`).

The returned function maps `lo…hi` onto the ramp and clamps outside it. A `null`, `undefined` or non-finite value gives
`var(--m-chart-none, transparent)`.

## Parameters

- `scale` — ramp, see above.
- `lo`, `hi` — data range.
- `mid` — diverging midpoint (default the middle).

## Returns

`(v: number | null | undefined) => string`.

## Example

```tsx
import { colorScale } from "march/charts";

const temps = [-8, -2, 3, 11, 19, 27];
const color = colorScale(["brand-blue", "white", "brand-orange"], -10, 30, 0); // cold, zero, hot

export const Strip = () => (
  <svg viewBox="0 0 240 40">
    {temps.map((t, i) => (
      <rect x={i * 40} width="40" height="40" style={{ fill: color(t) }} />
    ))}
  </svg>
);
```

## Common mistakes

- Setting `fill={color(v)}` as an attribute string in a CSP-strict app: pass it in `style` instead.
- Expecting values outside `lo…hi` to wrap or error: they stay at the end colour.
- Swapping `lo` and `hi` for a reversed ramp: pass the colours in the other order.
