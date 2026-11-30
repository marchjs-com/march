`pathBox(d)` measures an SVG path string and returns its bounding box as `[x0, y0, x1, y1]` (left, top, right, bottom).
It reads the path text only, so it works without a DOM, in a build script or on the server. `ChoroplethMap` uses it to
find the extent of the shapes you give it (so the map fits its frame) and to decide where a region is large enough
for a label. Use it yourself when you prepare `shapes` or a `viewBox` for your own map.

## Parameters

- `d` — the `d` attribute of an SVG path. All commands are understood, absolute and relative: `M L H V C S Q T A Z`.

## Returns

A tuple `[x0, y0, x1, y1]` in the path's own units. For an empty or unparsable path it returns `[0, 0, 0, 0]`.

The box is built from the points the path passes through (the end of every segment), so the control points of curves and
the bulge of arcs are ignored. For polygon-like map paths (straight lines, as in GeoJSON-derived shapes) it is exact; for a
strongly curved path the real outline can reach slightly beyond the box.

## Example

```ts
import { pathBox } from "march/charts";

const [x0, y0, x1, y1] = pathBox("M10 20L110 20L110 70L10 70Z");
// [10, 20, 110, 70]

// Fit a viewBox around your own shapes
const shapes = [{ id: "a", name: "A", d: "M0 0H50V30H0Z" }, { id: "b", name: "B", d: "M60 10h40v40h-40z" }];
const boxes = shapes.map((s) => pathBox(s.d));
const width = Math.max(...boxes.map((b) => b[2]));
const height = Math.max(...boxes.map((b) => b[3]));
// ChoroplethMap({ shapes, viewBox: [width, height] }) -> viewBox [100, 50]
```

## Common mistakes

- Expecting the exact outline of a curved path: only end points count.
- Passing a whole SVG element or a path list: it takes one path string (join several paths yourself).
