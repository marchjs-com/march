`collapseMode(root, groupId)` tells which **direction a group's strip would have** if it were collapsed now:
`"vertical"` (a narrow column; the title is turned -90 degrees) or `"horizontal"` (a thin band at title level). The
direction follows the parent split: a group in a **row** narrows horizontally, so its strip is vertical; a group in a
**col** narrows vertically, so its strip is horizontal.

## When to use

To draw or label a collapse button (a chevron that points left or up) before the collapse happens, or to decide the
direction of your own strip. `computeRects` uses the same rule to build real strips.

## Parameters

- `root`: the tree (`layout.root`).
- `groupId`: the group's id.

## Returns

`"vertical"` or `"horizontal"`. The nearest ancestor split that still has another open child decides (row gives
vertical, col gives horizontal); if collapsing would close the whole branch, the next split above decides. An unknown
id, or a lone group, gives `"horizontal"`.

## Example

```ts
import { collapseMode, groupOf } from "march/app-ui";

const g = groupOf(layout, "files")!;
const icon = collapseMode(layout.root, g.id) === "vertical" ? "chevron-left" : "chevron-up";
```

## Common mistakes

- Reading the direction of an already collapsed group from `collapseMode`: it describes the strip it WOULD get, with
  the group counted as closing now.
- Passing the whole `DockTree` instead of `layout.root`.
