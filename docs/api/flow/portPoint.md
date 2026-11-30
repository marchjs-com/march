`portPoint(flow, ref, side)` returns the centre of one port in world coordinates: the exact point where an edge should
start or end. It is how the canvas knows where to draw the line for `"hook.out"`, and how you can draw your own lines
or overlays on the same spot.

## When to use

- Drawing a custom edge, a marker or a tooltip attached to a specific port.
- Hit-testing in a test: "is the output of `hook` at the right place after a move?".
- Pairing with `edgePath` to build the SVG path between two ports yourself.

If you only need a node's rectangle, use `boundsOf`.

## Parameters and return value

- `flow`: the `FlowStore` that holds the node.
- `ref`: `"node.port"`, for example `"hook.out"`.
- `side`: `"in"` for an input port, `"out"` for an output port. It decides which list of the node type is searched
  and which edge of the node the point is on.
- Returns `{ x, y }` in world units, or `null` when the node does not exist or its type does not declare that port on
  that side. Logical `x`: it grows toward the inline
  end, so the canvas mirrors it in right-to-left pages.

Position: `x` is the node's `x` for inputs and `x + NODE_W` for outputs; `y` is `node.y + NODE_HEAD + index * PORT_ROW
+ PORT_ROW / 2`. A port name that the type does not declare gives `null`, so check the result before drawing.

## How it works

It reads `node.x()` and `node.y()` (signals), so inside an `effect` or a reactive child the result updates as the node
is dragged. Called outside one, it returns the current value once.

## Example

```ts
import { portPoint, edgePath } from "march/flow";

// A straight preview line from one port to another, drawn in your own SVG layer.
const a = portPoint(flow, "hook.out", "out");
const b = portPoint(flow, "check.in", "in");
if (a && b) {
  const d = edgePath(a, b); // "M…C…" for <path d={d} />
}
```

## Common mistakes

- Passing the wrong `side` for a port: `"hook.out"` with `"in"` looks in the inputs list, finds nothing and returns
  `null`.
- Treating the result as screen pixels. Convert it with the viewport (`zoom`, `x`, `y`) or use the canvas's own
  `flow.view`.
