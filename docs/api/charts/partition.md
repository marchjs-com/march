`partition` gives every node of a hierarchy an angular span (a start and an end angle) so the tree can be drawn as a
sunburst: the root is a full circle, its children share it in proportion to their values, their children share their
parent's wedge, and so on outwards.

## When to use

- A sunburst or any radial tree: build with **hierarchy**, compute `partition`, then draw each span with **arcPath**, using
  the node's `depth` for the ring radius.
- A rectangular treemap: **squarify**.

## How it works

Starting at the root with `[a0, a1]`, each node's span is divided among its children in order, by `child.value / node.value`;
the first child starts at the node's start angle. A node with value 0 gives its children spans of zero. The default span is a
full turn, `0` to `2π`, but you can pass a part of a circle (a half-circle sunburst, for example). Angles are radians,
clockwise from 12 o'clock like `polar` and `arcPath`.

The result is a `Map` from node to `[start, end]`; look a node up with `map.get(node)`. It includes the root. It contains
all nodes, whatever their depth; filter with `descendants` or `node.depth` as needed.

## Parameters

- `root` — the root node (a subtree root also works).
- `a0` — start angle (default 0).
- `a1` — end angle (default `2π`).

## Returns

`Map<HNode, [number, number]>`.

## Example

```tsx
import { hierarchy, partition, descendants, arcPath } from "march/charts";

const root = hierarchy({
  name: "All",
  children: [
    { name: "A", children: [{ name: "A1", value: 2 }, { name: "A2", value: 1 }] },
    { name: "B", value: 3 },
  ],
});
const spans = partition(root);
const ringW = 40;

export const Sunburst = () => (
  <svg viewBox="0 0 240 240">
    {descendants(root).map((n) => {
      const [a0, a1] = spans.get(n)!;
      return <path d={arcPath(120, 120, n.depth * ringW, (n.depth - 1) * ringW, a0, a1)} fill={`var(--m-cat-${n.branch + 1})`} />;
    })}
  </svg>
);
```

## Common mistakes

- Looking up a node of a different tree: the `Map` uses object identity.
- Forgetting that the root covers the whole circle: skip it (as `descendants` does) if you want a hollow centre.
