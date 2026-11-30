`groups(root)` lists every **tab group** (`TabsNode`) of a layout tree, in tree order (depth first, left to right and
top to bottom). It is the basic query the other model functions are built on, and the one to reach for when you need to
visit all groups: count them, find the open ones, or show a list.

## When to use

Use it when you have a `LayoutNode` (usually `layout.root`) and want the leaves. If you only want a group by panel use
`groupOf`, by id use `findNode`, and for the panel ids alone use `allPanels`.

## Parameters

- `root`: any `LayoutNode`: the whole `layout.root`, or a split inside it. A single group is returned as a list of one.

## Returns

A new array of the real `TabsNode` objects (not copies), so treat them as read-only: change a layout only through the
functions that return a new layout (`movePanel`, `collapseGroup`, ...). The array is empty only for a node with no groups.

## Example

```ts
import { groups, fromTree } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([0.3, tabs("files")], [0.7, tabs(["editor", "console"])]));

const open = groups(layout.root).filter((g) => !g.collapsed);
console.log(open.map((g) => g.panels)); // [["files"], ["editor", "console"]]
```

## Common mistakes

- Mutating the returned groups (`g.collapsed = true`): the layout is meant to be replaced, not edited in place.
- Expecting stable ids across `restoreLayout`: ids are issued again when a layout is read.
