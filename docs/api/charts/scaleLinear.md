`scaleLinear` maps numbers from a data range to a drawing range. Data is in dollars or degrees, the screen is in pixels; a
scale is the function that translates one to the other: `x(50)` gives the pixel for the value 50. It also goes the other
way (`invert`) and can produce ticks and a rounded domain.

## When to use

- Placing marks of a custom chart: bars, dots, grid lines, axes.
- Turning a pointer position back into a value (hover): `invert`.
- Dates: **scaleTime**. Categories: **scaleBand**. Colours: **colorScale**.

## How it works

`scaleLinear(domain, range)` returns a function with extra members. The mapping is a straight line through
`domain[0] → range[0]` and `domain[1] → range[1]`, extended past both ends (no clamping). Domain values may be numbers or
anything `Number()` can read.

- `s(v)` — the pixel for `v`. Values that are not numbers give `NaN`.
- `s.invert(px)` — the value at a pixel.
- `s.domain`, `s.range` — the stored pairs.
- `s.ticks(n = 5)` — "nice" values (see `niceTicks`) that lie inside the domain.
- `s.nice(n = 5)` — a new scale whose domain is rounded out to the ticks.

A reversed range flips the axis: `[height, 0]` makes larger values go up the screen, which is what charts want because
SVG's y points down. If the domain has zero width, every value maps to the middle of the range. The scale is immutable
and holds no state; create a new one when the data or the size changes.

## Parameters

- `domain` — `[min, max]` of the data (default `[0, 1]`).
- `range` — `[start, end]` in pixels (default `[0, 1]`).

## Returns

A `LinearScale`.

## Example

```tsx
import { scaleLinear } from "march/charts";

const data = [12, 48, 31, 90, 64];
const w = 300, h = 120;
const y = scaleLinear([0, Math.max(...data)], [h, 0]).nice(); // rounded to 0..100, flipped
const x = (i: number) => 20 + i * 55;

export const Bars = () => (
  <svg viewBox={`0 0 ${w} ${h}`}>
    {y.ticks(4).map((t) => <line x1="0" x2={w} y1={y(t)} y2={y(t)} stroke="var(--m-border)" />)}
    {data.map((v, i) => <rect x={x(i)} width="40" y={y(v)} height={h - y(v)} fill="var(--m-accent)" />)}
  </svg>
);
```

## Common mistakes

- Forgetting to flip the range for the y axis.
- Expecting clamping: out-of-range values map outside the range.
- Using `.nice()` on the result of `nice()` and expecting the original: each call is a new scale.
