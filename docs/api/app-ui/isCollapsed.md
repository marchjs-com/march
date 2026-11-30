`isCollapsed(node)` tells whether a layout node is folded into a strip. A **group** is collapsed when its `collapsed`
flag is set; a **split** counts as collapsed when every child of it is. This is the rule that lets a whole column of
closed groups turn into one strip.

## When to use

Use it to decide how a node is drawn or whether it takes space: `computeRects` uses it to give a collapsed child just a
strip, and `collapseMode` to choose the strip direction. In your own UI use it for a "panel is closed" state of a
group or a whole branch. For one panel, use `groupOf(layout, id)?.collapsed`.

## Parameters

- `node`: a `LayoutNode`, from `layout.root`, `findNode` or `groups`.

## Returns

`true` for a collapsed group or a split with only collapsed children (an empty split is vacuously `true`), `false`
otherwise. A well-formed layout never has its root collapsed: `normalize` reopens the first group.

## Example

```ts
import { isCollapsed, findNode } from "march/app-ui";

// Show a badge on a toolbar button when the whole right-hand branch is folded away.
const right = findNode(layout, "s2");
const folded = right ? isCollapsed(right) : false;
```

## Common mistakes

- Reading `node.collapsed` on a split: only groups have the flag, use `isCollapsed`.
- Expecting `false` when one child is open: the split is open as soon as one child is.
