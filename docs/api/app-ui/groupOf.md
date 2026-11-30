`groupOf(layout, panel)` finds the **tab group that holds a panel**. Almost every action on a panel (activate, move,
collapse, maximize) first needs its group, because collapse and maximize work on groups, not on single panels.

## When to use

Use it to ask "where is this panel, and is its group collapsed or active?". For a node by id use `findNode`; for all
groups use `groups`.

## Parameters

- `layout`: a `DockTree`. Note it takes the whole layout, not `root`.
- `panel`: the panel id.

## Returns

The `TabsNode` (`{ t: "tabs", id, panels, active, collapsed, px? }`) that lists the panel, or `null` when the panel is
not in the layout. It is the real node, so read it, do not edit it.

## Example

```ts
import { groupOf, collapseGroup } from "march/app-ui";
import type { DockTree } from "march/ui";

// Fold the group of "console" unless it is the last open group.
function foldConsole(layout: DockTree): DockTree {
  const g = groupOf(layout, "console");
  return g && !g.collapsed ? collapseGroup(layout, g.id) : layout;
}
```

## Common mistakes

- Not handling `null`: a panel the layout does not know has no group.
- Assuming `g.active === panel` means the panel is visible: the group may be collapsed or covered by another maximized one.
- Passing `layout.root`: the function expects the `DockTree`.
