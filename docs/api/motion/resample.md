`resample` turns an SVG path (a `d` string) into a fixed number of points spaced evenly along its length. It is the
step that lets two shapes with different drawings (a star with 10 straight edges, a circle made of 4 curves) be
compared point by point, which is what you need to morph one into the other. March's `morphPath` and
`interpolatePath` use it internally when two paths do not share the same commands.

## When to use

- You build your own path morph, a chart or a custom animation and need the same number of points from two shapes:
  **resample**.
- You just want one path to turn into another: use `morphPath` (SVG helpers) or `interpolatePath`, which call
  `resample` for you.
- You want a point and direction at a given distance along one path: use `pathSampler` instead.

## How it works

The path is first flattened into polylines (curves become short straight segments). If the path has several
subpaths (several `M` commands), `resample` takes the longest one only. It then walks that outline and returns `n`
points at equal distances from each other, so long and short edges get the same density of points. For an open path the
first point is the start and the last is the end. For a closed path (it ended with `Z`) the points go around once and
the first point is not repeated at the end, so the last point is one step before the start.

## Parameters

- `d` — the SVG path data, with any commands (`M L H V C S Q T A Z`, absolute or relative).
- `n` — the number of points, default `64`. More points follow curves more closely but cost more to animate.

## Returns

`{ pts, closed }`: `pts` is a flat array `[x0, y0, x1, y1, …]` of `n * 2` numbers, `closed` says whether the shape was
closed. Feed `pts` to `toD(pts, closed)` to get a `d` string back.

## Example

```ts
import { resample, toD } from "march/motion";

const star = "M50 5 L61 38 L95 38 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 L39 38 Z";
const circle = "M50 5 A45 45 0 1 1 49.9 5 Z";

// both shapes now have exactly 48 points, so point i of one matches point i of the other
const a = resample(star, 48);
const b = resample(circle, 48);

// a hand-made halfway shape
const mid = a.pts.map((v, i) => v + (b.pts[i]! - v) * 0.5);
const d = toD(mid, a.closed && b.closed);
```

## Common mistakes

- Passing a path with several shapes and expecting all of them: only the longest subpath is used.
- Assuming the start points line up: two shapes' point 0 may be on opposite sides; `interpolatePath` rotates the
  start of closed shapes to reduce travel, a hand-made morph does not.
- Using a tiny `n` (such as 6) for a curve: the result is a polygon.
