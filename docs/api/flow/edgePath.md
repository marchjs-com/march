`edgePath(a, b)` builds the SVG path string for a flow edge: a smooth cubic Bezier curve that leaves point `a` toward the
inline end and arrives at point `b` from the inline start. It is the shape every connection on a `FlowCanvas` has.

## When to use

When you draw an edge yourself on the same world coordinates as the canvas: a preview line while a custom tool drags, a
highlighted route, an export to SVG. Get the end points from `portPoint`. For ordinary editing, `FlowCanvas` draws the
edges and you never call it.

## Parameters and return value

- `a`: the start point `{ x, y }` (an output port).
- `b`: the end point `{ x, y }` (an input port).
- Returns a `d` string such as `"M0 10C48 10 -48 90 0 90"`, ready for `<path d={...} />`.

## How it works

The curve is `M a C (a.x + dx, a.y) (b.x - dx, b.y) b`. The handle length `dx` is at least 48, grows to half of the
horizontal distance between the points, and when `b` lies *behind* `a` (a loop back to an earlier node) it grows
further, up to 160, so the edge swings out and around the nodes instead of cutting through them. The handles are always
horizontal, so edges meet ports straight on.

It is a pure function: same points, same string. Points use logical `x`; in a right-to-left page the canvas mirrors the
whole drawing, so you do not flip anything yourself.

## Example

```ts
import { edgePath, portPoint } from "march/flow";

// A path that can be put into <path d={d()} />, redrawn when either node moves.
const d = () => {
  const a = portPoint(flow, "hook.out", "out");
  const b = portPoint(flow, "check.in", "in");
  return a && b ? edgePath(a, b) : "";
};
```

## Common mistakes

- Passing screen coordinates (pixels). Use world coordinates, and place the path inside the same transformed layer as
  the canvas's edges.
- Swapping the arguments: the curve is not symmetric, the handle leaves `a` toward the inline end.
