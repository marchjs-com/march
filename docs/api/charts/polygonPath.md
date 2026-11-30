`polygonPath` draws a closed polygon whose corners lie on rays that leave a centre at equal angles. You give it the radius
of each corner and it spaces the corners evenly around the circle. That is the shape of a radar chart: the web of
concentric rings and the filled outline of one series.

## When to use

- Radar grid rings (every corner at the same radius) and the shape of one data series (a different radius per axis).
- Any regular or "spiky" polygon around a point: stars, hexagons.
- Smooth round shapes: **arcPath** / **arcLine**. Free-form lines through screen points: **linePath**.

## How it works

With `n = radii.length`, corner `i` is at angle `i * 2π / n`, clockwise from 12 o'clock, at distance `radii[i]` from
`(cx, cy)` (see `polar`). The first corner is straight above the centre. The path is `M … L … L … Z`, coordinates
rounded to two decimals. An empty list returns `""`.

A radius of 0 puts that corner at the centre, which is how a series with a missing value looks; the function does not
treat `null` specially, so replace missing values with a number before calling.

## Parameters

- `cx`, `cy` — centre.
- `radii` — one radius per corner, in order.

## Returns

A closed path string, or `""`.

## Example

```tsx
import { polygonPath } from "march/charts";

const scores = [0.9, 0.5, 0.7, 0.4, 0.8]; // five axes, 0..1
const R = 80;

export const Radar = () => (
  <svg viewBox="0 0 200 200">
    {/* three grid rings: every corner at the same radius */}
    {[0.33, 0.66, 1].map((k) => (
      <path d={polygonPath(100, 100, scores.map(() => R * k))} fill="none" stroke="var(--m-border)" />
    ))}
    {/* the data shape */}
    <path d={polygonPath(100, 100, scores.map((s) => R * s))} fill="var(--m-accent)" fill-opacity="0.3" />
  </svg>
);
```

## Common mistakes

- Passing `null` or `undefined` radii: coordinates become `NaN`.
- Expecting the first axis to point right: it points up.
