`allPanels(root)` returns the ids of every panel that is somewhere in a layout tree, in tree order. It answers "which
panels does this layout show?", whether a group is open or collapsed.

## When to use

Use it to check whether a panel is in the layout before adding it, to build a "panels" menu, or to compare a saved
layout with the panels the app now offers. `addMissing` and `restoreLayout` use it for exactly that. To learn where a
panel is, use `groupOf`.

## Parameters

- `root`: a `LayoutNode`, usually `layout.root`.

## Returns

A new `string[]`: the panels of the first group, then of the second, and so on; within a group in tab order. Panels in a
collapsed group are included; a panel appears at most once in a well-formed layout.

## Example

```ts
import { allPanels, fromTree } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([0.5, tabs("files")], [0.5, tabs(["editor", "console"], { collapsed: false })]));

allPanels(layout.root); // ["files", "editor", "console"]
const hidden = ["inspector"].filter((id) => !allPanels(layout.root).includes(id)); // ["inspector"]
```

## Common mistakes

- Treating the result as "the visible panels": collapsed groups and background tabs are included too.
- Looking up positions in the array as if they were tab indexes of one group.
