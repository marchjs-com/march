`flatten(d, steps)` turns an SVG path string (the `d` attribute) into **plain polylines**: lists of straight-line points.
Curves and arcs are approximated by short straight segments, so everything downstream (measuring length, picking a
point at 40 %, comparing two shapes) only has to deal with straight lines. It is the geometry step under
`pathLength()`, `pathSampler()`, `resample()`, `interpolatePath()` and the SVG helpers `followPath()` and
`morphPath()`.

## When to use

- You need the actual points of a path, for example to draw it on a canvas or hit-test it.
- You build your own SVG motion helper on top of the same parser the engine uses.
- For the length of a path use `pathLength(d)`; for "the point and angle at 30 %" use `pathSampler(d)`; to morph one
  path into another use `interpolatePath()`. Those call `flatten` for you.

## How it works

`d` is parsed command by command (`M L H V C S Q T A Z`, absolute and relative). Each `M` starts a new subpath.
Cubic (`C`, `S`) and quadratic (`Q`, `T`) curves are sampled into `steps` points each; elliptical arcs (`A`) are
converted from the SVG endpoint form to a centre form and sampled with a similar density. `Z` closes the subpath: the
polyline gets a final point back at the start (if it was not already there) and `closed` is `true`. Subpaths that end
up with fewer than two points (a lone `M`) are dropped.

## Parameters

- `d` (`string`): the path data, as written in a `<path d="…">`.
- `steps` (number, default `16`): points per curve segment. Higher is smoother and heavier; 16 is invisible for
  typical icons, large shapes may want 32 or more.

## Returns

`{ pts: number[]; closed: boolean }[]`: one entry per subpath. `pts` is flat: `[x0, y0, x1, y1, …]`.

## Example

```ts
import { flatten } from "march/motion";

// A rounded "tab" shape: one subpath with a curve and a close command
const polys = flatten("M0 40 L0 10 Q0 0 10 0 L50 0 Q60 0 60 10 L60 40 Z", 8);

const ctx = (document.querySelector("canvas") as HTMLCanvasElement).getContext("2d")!;
for (const { pts, closed } of polys) {
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  if (closed) ctx.closePath();
  ctx.stroke();
}
```

## Common mistakes

- Treating the result as exact: curves are polylines. The length measured from it is slightly short; raise `steps` for
  precision.
- Expecting one array: the result is an array of subpaths, even for a path with a single `M`.
- Passing a whole `<svg>` string or a `points="…"` attribute: only `d` syntax is understood.
