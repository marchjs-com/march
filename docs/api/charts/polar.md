`polar` converts a polar coordinate (an angle and a distance from a centre) into the `[x, y]` point you can draw in SVG.
Round charts such as pies, radars, gauges and sunbursts think in angles; the screen thinks in x and y. `polar` is the
bridge, and all the other arc helpers in `march/charts` use the same convention.

## When to use

- You need the position of a label, a tick or a marker on a circle (the middle of a pie slice, the tip of a gauge needle).
- You need a whole slice or ring outline: use **arcPath** (filled) or **arcLine** (stroke only) instead.
- A closed shape through several points on a circle (radar): **polygonPath**.

## How it works

Angles are in radians and measured clockwise from 12 o'clock: `0` points straight up, `Math.PI / 2` points right,
`Math.PI` points down. The y axis of SVG grows downward, which is why the formula is
`[cx + r * sin(a), cy - r * cos(a)]`. A full turn is `Math.PI * 2`. Nothing is rounded: the result is the exact point.

## Parameters

- `cx`, `cy` — the centre of the circle.
- `r` — the radius (distance from the centre).
- `a` — the angle in radians, clockwise from 12 o'clock.

## Returns

A tuple `[x, y]`.

## Example

```tsx
import { polar } from "march/charts";

const [cx, cy, r] = [100, 100, 80];

// The middle of a slice that spans from 0 to a quarter turn
const mid = (0 + Math.PI / 2) / 2;
const [lx, ly] = polar(cx, cy, r * 0.6, mid);

export const Label = () => (
  <svg viewBox="0 0 200 200">
    <text x={lx} y={ly} text-anchor="middle">25%</text>
  </svg>
);
```

## Common mistakes

- Using degrees: pass `deg * Math.PI / 180`.
- Expecting 0 at 3 o'clock like in math textbooks: here 0 is at 12 o'clock and angles run clockwise.
