`linePath` turns a list of screen points into the `d` string of an SVG path: the line of a line chart or the outline of an
area. It decides how the line travels between the points (straight, smoothed or stepped) and how missing data is shown.

## When to use

- The stroke of a line series from points you already converted to pixels (with `scaleLinear`, `scaleTime`, `scaleBand`):
  **linePath**.
- A filled band between a top line and a baseline: **areaPath**.
- You only need to use a chart: **LineChart** and **AreaChart** already do this.

## How it works

Points are `[x, y]` in screen coordinates (y grows downward). A `null` entry, or a point with a non-finite coordinate, is a
gap.

- By default each run of consecutive points becomes its own sub-path `M…`, so a gap breaks the line.
- With `connect = true` the gaps are removed and the line is drawn through the remaining points as one run (`null`
  entries and non-finite points are both skipped, like the gaps of the default mode).
- A run of one point gives a path `M x,y` with nothing to stroke.

`curve` is one of:

- `"linear"` (default): straight segments.
- `"smooth"`: a monotone cubic (Fritsch-Carlson). It never overshoots, so a curve never dips below the lowest data point.
  Needs increasing x.
- `"step"`: a horizontal step half-way between two points.
- `"step-before"`: the line goes vertically at the left point's x, then runs horizontally to the next point.
- `"step-after"`: the line runs horizontally from the left point, then goes vertically at the next point's x.

Coordinates are rounded to one decimal.

## Parameters

- `pts` — `([x, y] | null)[]`.
- `curve` — `Curve`, default `"linear"`.
- `connect` — `true` to bridge gaps (default `false`).

## Returns

A path string (empty for no points).

## Example

```tsx
import { linePath, scaleLinear } from "march/charts";

const data: (number | null)[] = [4, 7, null, 6, 9, 12];
const x = scaleLinear([0, data.length - 1], [10, 190]);
const y = scaleLinear([0, 12], [90, 10]);
const pts = data.map((v, i) => (v == null ? null : ([x(i), y(v)] as const)));

export const Spark = () => (
  <svg viewBox="0 0 200 100" fill="none" stroke="var(--m-accent)" stroke-width="2">
    <path d={linePath(pts, "smooth")} />          {/* two separate runs: a gap at index 2 */}
    <path d={linePath(pts, "smooth", true)} stroke-dasharray="3 3" /> {/* bridged */}
  </svg>
);
```

## Common mistakes

- Passing data values instead of pixel points.
- Using `"smooth"` with unsorted x.
- Filling the result: fill needs a closed shape; use `areaPath`.
