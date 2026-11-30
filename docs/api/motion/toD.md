`toD(points, closed)` turns a flat list of coordinates into an SVG path string (the `d` attribute of a `<path>`). It is the
last step of the path helpers in `march/motion`: after you resample, flatten or interpolate a shape into plain points,
`toD` writes them back as `M x y L x y ... Z` so you can put the result on a `<path>`.

## When to use

- You computed points yourself (a polygon, a wave, a chart line) and need a `d` string: `toD`.
- You have a `d` string and want it as points: `flatten(d)` or `resample(d, n)` give you polylines.
- You want a path halfway between two shapes: `interpolatePath(a, b)` returns a function that already produces `d`
  strings (it uses `toD` internally for shapes that need resampling).
- Smooth curves: `toD` writes only straight line segments, so use many points or write the curve commands (`C`, `Q`)
  yourself.

## How it works

`points` is a flat array `[x0, y0, x1, y1, ...]` (a plain array or a typed array such as `Float64Array`), not an array of
`{ x, y }` objects. The first pair becomes `M` (move to) and every following pair `L` (line to). With `closed` true a
`Z` is appended, joining the last point to the first. Every number is rounded to two decimals so the string stays short.
An empty list gives an empty string. An odd trailing value is read as a pair with a missing y (so make sure the length
is even).

The function is pure: it touches no DOM and returns a new string every call.

## Parameters

- `points` - the coordinates, flat: `[x0, y0, x1, y1, ...]`. Any `ArrayLike<number>`.
- `closed` - `true` to close the shape with `Z` (a polygon), `false` to leave it open (a line).

## Returns

A path string such as `"M0 0L10 20L30 5Z"`.

## Example

```tsx
import { toD } from "march/motion";

// A sine wave sampled at 60 points, as one open polyline.
function Wave(props: { width: number; height: number; amplitude: number }) {
  const n = 60;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * props.width;
    const y = props.height / 2 + Math.sin((i / (n - 1)) * Math.PI * 4) * props.amplitude;
    pts.push(x, y);
  }
  return <svg width={props.width} height={props.height}>
    <path d={toD(pts, false)} fill="none" stroke="currentColor" stroke-width="2" />
  </svg>;
}
```

## Common mistakes

- Passing `[{ x, y }, ...]` objects: it expects a flat number array.
- An odd length: the last number has no partner and produces `NaN` in the string.
- Expecting curves or a very precise shape: values are rounded to 0.01 and only lines are drawn.
