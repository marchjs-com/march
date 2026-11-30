`arcLine` returns an open SVG path that follows a circle from one angle to another. There is no fill area and no line back
to the centre: you draw it with `stroke`. It is the shape of a gauge track, a progress ring, a radial axis or a ring
around a chart.

## When to use

- A curved line to stroke (gauge band, ring progress, an arc axis): **arcLine**.
- A filled slice or ring segment: **arcPath**.

## How it works

Angles are radians, clockwise from 12 o'clock. The path starts at the point of `a0`, then a single circular arc to `a1`
(it picks the "large arc" flag itself when the span is more than half a turn). Coordinates are rounded to two decimals.

- A span of a full turn (2π) or more draws a complete closed circle, made of two half arcs (a single SVG arc cannot start
  and end at the same point, so it is split in the middle). There is no gap.
- `a1 <= a0` returns `""`.

To show progress, draw the track with the full span and the value with the same start angle and a shorter end angle, with
`stroke-linecap="round"` for a friendly look.

## Parameters

- `cx`, `cy` — centre.
- `r` — radius of the line.
- `a0`, `a1` — start and end angle in radians.

## Returns

A path string, or `""` when the span is empty.

## Example

```tsx
import { arcLine } from "march/charts";

let $value = 0.72; // 0..1
const start = -Math.PI * 0.75, span = Math.PI * 1.5; // a three-quarter gauge, open at the bottom

export const Gauge = () => (
  <svg viewBox="0 0 200 200" fill="none" stroke-width="14" stroke-linecap="round">
    <path d={arcLine(100, 100, 80, start, start + span)} stroke="var(--m-surface-3)" />
    <path d={arcLine(100, 100, 80, start, start + span * $value)} stroke="var(--m-accent)" />
  </svg>
);
```

## Common mistakes

- Filling it: an open arc has no inside; use `arcPath` for fills.
- Giving a span longer than a turn and expecting it to wind around twice: anything from one turn up is the same single
  closed circle.
