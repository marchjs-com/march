`findNode(layout, id)` returns a node of the layout tree by its **id**: a split (`"s2"`) or a tab group (`"g3"`).
Ids are what the pixel results (`computeRects`, `hitTest`) and the editing functions (`collapseGroup`, `equalize`,
`resizeSplit`) talk about, so this is how you get from an id back to the node.

## When to use

Use it when you hold an id from a `Rects`, a `Hit` or a `StripRect` and want the node. When you know a panel use
`groupOf`; for all groups use `groups`.

## Parameters

- `layout`: the `DockTree` (not `root`).
- `id`: a node id as in `node.id`. Ids belong to one layout: after `restoreLayout` or `fromTree` they are issued again.

## Returns

The `LayoutNode` (`TabsNode` or `SplitNode`), or `null` when no node has that id. It is the real node: read only.
Use `node.t` to tell `"tabs"` from `"row"` / `"col"`.

## Example

```ts
import { findNode, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 0, y: 0, w: 1000, h: 600 });
for (const strip of rects.strips) {
  const node = findNode(layout, strip.id);
  console.log(strip.id, node?.t); // "g4 tabs" or "s3 row"
}
```

## Common mistakes

- Using an id from an old layout after loading another one.
- Forgetting the `null` case.
- Assuming a group id when it can also be a split: check `node.t === "tabs"` before using `panels`.
