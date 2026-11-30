`arcPath` returns the SVG path (`d` attribute) of a slice of a circle or ring: a pie slice, a donut segment, a gauge
band, a sunburst cell. You give it the centre, the radii and the start and end angle; it gives you a closed shape to fill.

## When to use

- A filled wedge or ring segment: **arcPath**.
- Only an outline stroke with no fill (a gauge track, a progress ring drawn with `stroke-width`): **arcLine**.
- The position of a single point on the circle: **polar**.

## How it works

Angles are radians, clockwise from 12 o'clock (see `polar`). `r` is the outer radius and `r0` the inner one.

- `r0 = 0` draws a pie slice: an arc along the outer edge, then straight lines back to the centre.
- `r0 > 0` draws an annular sector (a donut segment): the outer arc, a line to the inner radius, the inner arc back, closed.
- If the span `a1 - a0` reaches a full turn (2π), the result is a full circle made of two half arcs, a ring when `r0 > 0`
  (the inner circle is drawn the other way round so the hole stays empty).
- If `a1 <= a0` the span is empty and you get `""`.

Coordinates are rounded to two decimals. The function does not animate; to animate a slice, interpolate the angles (for
example with `tween`) and call `arcPath` for each frame.

## Parameters

- `cx`, `cy` — centre.
- `r` — outer radius.
- `r0` — inner radius (0 for a pie slice).
- `a0`, `a1` — start and end angle in radians.

## Returns

A path string, or `""` for an empty span.

## Example

```tsx
import { arcPath } from "march/charts";

const parts = [30, 50, 20]; // values
const total = parts.reduce((a, b) => a + b, 0);
let from = 0;

const slices = parts.map((v, i) => {
  const to = from + (v / total) * Math.PI * 2;
  const d = arcPath(100, 100, 80, 50, from, to); // donut: outer 80, inner 50
  from = to;
  return <path d={d} fill={`var(--m-cat-${i + 1})`} />;
});

export const Donut = () => <svg viewBox="0 0 200 200">{slices}</svg>;
```

## Common mistakes

- Swapping the radii: `r` is the outer one, `r0` the inner one.
- Passing degrees.
- Drawing a full circle with `a1 = a0 + TAU` and `r0 > 0` and expecting a filled disc: you get a ring.
