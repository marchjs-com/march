`normalize(layout)` **tidies a layout tree** after it was edited. It removes empty groups, replaces a split with one child
by that child, merges a split nested in a split of the same direction, makes the weights of each split sum to 1, makes
every group's active tab valid, and makes sure at least one group is open. It is called at the end of nearly every
editing function, so a layout from `march/app-ui` is normally already clean.

## When to use

Call it yourself only when you change a layout by hand (for example, build one object and edit `panels` directly) before
passing it to `DockLayout` or `computeRects`. Normally you do not need it.

## Parameters

- `layout`: a `DockTree`. **It is changed in place** (the other editing functions copy first).

## Returns

The same `DockTree`, for chaining. Details: the active tab falls back to the first panel; if the whole tree is
collapsed the first group opens; `max` is cleared if the maximized group no longer exists or is collapsed; an empty
tree becomes one empty group.

## Example

```ts
import { fromTree, normalize, groupOf } from "march/app-ui";
import { row, tabs } from "march/ui";

const layout = fromTree(row([1, tabs("a")], [1, tabs("b")]));
groupOf(layout, "b")!.panels.length = 0; // hand edit: the group is now empty
normalize(layout); // the empty group goes; the split with one child collapses to the "a" group
layout.root.t; // "tabs"
```

## Common mistakes

- Expecting a copy: it mutates its argument.
- Hand-editing ids or weights and skipping it: weights not summing to 1 give odd sizes.
