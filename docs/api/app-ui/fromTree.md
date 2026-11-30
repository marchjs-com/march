`fromTree(tree)` turns a tree written without ids (what `row`, `col` and `tabs` build) into a complete **`DockTree`**: it
gives every node an id, fills in defaults, and tidies it with `normalize`. It is how a preset becomes a layout the
other functions can work with.

## When to use

Use it when you build a layout by hand in code, in a test or on a server, or when you want a `DockTree` to pass to
`DockLayout`'s `api.load`. `DockLayout` calls it for you for `presets` and `layout`. If panels may be unknown, pass the
result through `restoreLayout(…, defs)` so unknown ones drop and missing ones are added.

## Parameters

- `tree`: a `TreeSpec`. Groups without `active` get their first panel; `collapsed` defaults to `false`.

## Returns

A new `DockTree`: `{ v: LAYOUT_V, seq, max: null, root }`. Ids are `g1`, `g2`... for groups and `s1`... for splits;
`seq` is the next number to issue. The input is cloned, not changed. Weights are scaled to sum 1.

## Example

```ts
import { fromTree, allPanels } from "march/app-ui";
import { row, col, tabs } from "march/ui";

const layout = fromTree(row([1, tabs("files")], [3, col([2, tabs("editor")], [1, tabs("console")])]));

layout.root.sizes; // [0.25, 0.75]
allPanels(layout.root); // ["files", "editor", "console"]
```

## Common mistakes

- Expecting stable ids: they are issued in tree order each time and are only meaningful for that one layout.
- Skipping `restoreLayout` when the panel list is dynamic: `fromTree` trusts the ids it gets.
