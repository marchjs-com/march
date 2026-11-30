`row` writes a **horizontal split** inside a preset tree for `DockLayout`: its children sit side by side, left to
right. Like `col` and `tabs` it is a small helper that returns plain data (a `TreeSpec`) with no ids and no pixels.

## When to use

Use `row` for columns of a workspace: a file tree, the editor, an inspector. Use `col` when areas stack, and `tabs` for
the leaves that hold panels. You call it inside `Preset.tree`; a saved layout is already a complete `DockTree`.

## Parameters

`row(...items)` takes any number of `[weight, child]` pairs, left to right. `weight` is a relative share of the width,
so `[1, a], [3, b]` gives `a` a quarter. The weights are scaled to sum 1 in `fromTree`; the pixel sizes come later from
`computeRects`, which also keeps each panel's minimum width. `child` is `tabs(...)`, `col(...)` or another `row(...)`.

## Returns

A `TreeSpec` of `{ t: "row", kids, sizes }`. The arguments are not modified and nothing touches the DOM.

## Example

```ts
import { DockLayout, row, col, tabs } from "march/ui";

const presets = {
  main: {
    title: "Main",
    tree: () => row([0.2, tabs("files")], [0.6, tabs(["a.ts", "b.ts"])], [0.2, col([0.5, tabs("outline")], [0.5, tabs("props")])]),
  },
};

export const Ide = () => <DockLayout panels={panels} presets={presets} persist="ide" />;
```

## Common mistakes

- Forgetting the weight: write `[0.25, tabs("files")]`, not `tabs("files")`.
- A single child: `normalize` removes a split with one child, so `row([1, tabs("x")])` is just that group.
- Adding gaps to the weights: the gap between areas is a fixed metric (`METRICS.gap`) taken out first.
