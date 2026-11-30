`boundsOf(flow, ids?)` returns the rectangle that contains some or all nodes of a flow, in world units: `{ x, y, w, h }`.
It is what "fit to screen", the minimap and a "frame the selection" command need to know.

## When to use

- Fitting the view to the drawing (`flow.view.peek()?.fit()` does this for you).
- Framing only a few nodes, for example the selection or the nodes of one group.
- Sizing an export (a PNG or SVG of the flow) or checking in a test that a layout stayed inside a box.

## Parameters and return value

- `flow`: the `FlowStore`.
- `ids`: optional list (any iterable) of node ids. Without it every node counts. Ids that are not nodes are ignored.
- Returns `{ x, y, w, h }` (top-left corner and size), or `null` when there is nothing to measure (an empty flow, or
  none of `ids` is a node).

Width runs from the leftmost node's `x` to the rightmost `x + NODE_W`; height runs to the lowest `y + node.h()`, where
`h` is the node's measured height (a default until the canvas has measured it).

## How it works

It reads the position and height signals of each node, so inside an `effect` or a reactive child the rectangle follows
dragging and resizing. Use `untrack` around it when you only want a snapshot.

## Example

```ts
import { boundsOf } from "march/flow";
import { effect } from "march";

// Log the size of the selection whenever it moves or changes.
effect(() => {
  const b = boundsOf(flow, flow.selection());
  if (b) console.log(`${Math.round(b.w)} x ${Math.round(b.h)} units`);
});
```

## Common mistakes

- Passing group ids or edge ids in `ids`: only node ids count. Use the group's `nodes` list.
- Forgetting the `null`: an empty flow has no bounds.
- Reading the result as pixels; multiply by the viewport zoom.
