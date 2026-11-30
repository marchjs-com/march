`pathLength(d)` returns how long an SVG path is, in the path's own coordinate units, from its `d` string alone. It needs
no DOM element: you can call it in a worker, on the server, in a test, or before the path is even in the page. Typical
uses are sizing a `stroke-dasharray` for a line-drawing effect, or computing how long an animation along a path should take
at a given speed.

## When to use

- You need the length of a path as a number, without an element: **pathLength**.
- A line-drawing animation: **drawPath**, which does not need the length at all (it normalises it).
- A point or angle at some fraction of the path: **pathSampler**.
- The browser's own measure for a live element: `path.getTotalLength()`; it is exact, but needs the element in the
  document.

## How it works

The path is parsed and flattened into straight segments: every curve (cubic, quadratic, arc) becomes 16 short lines,
and the lengths of all subpaths (every `M`) are added up. A jump between subpaths is not counted. Because curves are
approximated by lines, the result is a tiny bit shorter than the true length (by a hair on smooth curves); it is always the same for the same `d`, so it is safe for comparisons and scaling.

The unit is the user unit of the path's coordinate system. If the SVG is scaled with a `viewBox`, the same number of
units is drawn bigger or smaller on screen. Transforms on the element are not applied.

## Parameters

- `d` - the path data string.

## Returns

A number: the total length, `0` for an empty or unparsable path.

## Example

```ts
import { pathLength } from "march/motion";

const route = "M10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80";

// travel along it at a constant 120 units per second, whatever its shape
const ms = (pathLength(route) / 120) * 1000;
console.log(Math.round(ms), "ms");

// or size a dash by hand (drawPath does this for you with pathLength="1")
const L = pathLength(route);
// <path d={route} style={{ strokeDasharray: `${L}`, strokeDashoffset: `${L}` }} />
```

## Common mistakes

- Comparing it with a pixel size on screen: it is in the path's own units, before any `viewBox` scaling.
- Expecting `getTotalLength()` precision to the last digit: this one is an approximation by line segments.
- Passing a path with a gap and counting on it to be included: only the drawn segments of each subpath are measured.
