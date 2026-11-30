`collapseGroup(layout, groupId, geo?)` folds a group into a thin **strip** (the dock's version of "close": nothing is
deleted, the panels stay in the tree). The strip is vertical when the group is a column of a row and horizontal when it
is a band of a column; its neighbours take the room. When all children of a split are collapsed they become one strip.

## When to use

For a "hide this panel" or "collapse sidebar" action. To bring it back use `restoreGroup` or `reveal`; to collapse
everything but one group use `focusOnly`.

## Parameters

- `layout`: the `DockTree`.
- `groupId`: the group's id.
- `geo`: optional `{ area, opts }`, the same area and `RectOptions` you give `computeRects`. With it, the pixel size
  of the group is stored (`px`) so `restoreGroup` can give it back exactly; without it the old weight is used.

## Returns

A new `DockTree`. The same `layout` comes back when `canCollapse` is false (last open group), or the id is unknown or not
a group. If the group was maximized, the maximize ends.

## Example

```ts
import { collapseGroup, computeRects, groupOf } from "march/app-ui";

const area = { x: 8, y: 8, w: 1200, h: 700 };
const g = groupOf(layout, "console")!;
// Remember the console's size in pixels so it opens as large as it was.
const folded = collapseGroup(layout, g.id, { area });
console.log(groupOf(folded, "console")?.collapsed); // true
```

## Common mistakes

- Expecting the panels to be removed or unmounted: they stay alive and hidden.
- Collapsing the last open group: it is refused silently.
- Passing a different `area` than the one on screen: the stored pixel size will be off.
