`areaPath` builds the closed outline of a band between a top line and a base line: the filled part of an area chart, a
stacked series, a range or confidence band. Both lines are given as screen points, and the base is drawn back along the
same curve so the two edges match.

## When to use

- A filled area under a line (base = the baseline at y of 0), a stacked layer (base = the layer below), or a min-max band:
  **areaPath**.
- Only the stroke of the top edge: **linePath** (draw it on top of the area).

## How it works

`top` and `base` must have the same length and index `i` of each describes the same x. For each `i` where both are non-null
the pair is kept; as soon as either is `null` (or missing) the current run is closed and a new one starts, so missing data
leaves a hole instead of a slope.

Each run becomes `M top… L base… Z`: the top line forward and the base line backward, then closed. The curve applies to
both edges. For `"step-after"` and `"step-before"` the base is drawn with the opposite one because it is walked in the
reverse direction; that keeps the two edges identical. Coordinates are rounded to one decimal. For a single-point run the
shape has no area.

## Parameters

- `top` — upper edge, `([x, y] | null)[]`.
- `base` — lower edge, same length.
- `curve` — `"linear"` (default), `"smooth"`, `"step"`, `"step-before"` or `"step-after"`, the same as in `linePath`.

## Returns

A path string; empty if there is nothing to draw.

## Example

```tsx
import { areaPath, linePath, scaleLinear } from "march/charts";

const vals = [3, 5, 4, 8, 6];
const x = scaleLinear([0, vals.length - 1], [10, 190]);
const y = scaleLinear([0, 10], [90, 10]);
const top = vals.map((v, i) => [x(i), y(v)] as const);
const base = vals.map((_, i) => [x(i), y(0)] as const); // the baseline

export const AreaSpark = () => (
  <svg viewBox="0 0 200 100">
    <path d={areaPath(top, base, "smooth")} fill="var(--m-accent)" fill-opacity="0.2" />
    <path d={linePath(top, "smooth")} fill="none" stroke="var(--m-accent)" stroke-width="2" />
  </svg>
);
```

## Common mistakes

- Arrays of different lengths: the base is read by the top's index and missing entries cut the area.
- Using a different curve for the line and the area: the edge no longer lines up with the stroke.
