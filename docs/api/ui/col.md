`col` writes a **vertical split** inside a preset tree for `DockLayout`: its children are stacked top to bottom. It
is a small helper that builds plain data (a `TreeSpec`), not a component, and it has no ids and no pixel sizes yet.
You use it together with `row` and `tabs` inside the `tree` function of a `Preset`.

## When to use

Use `col` when a preset needs areas on top of each other, for example an editor with a console under it. Use `row`
when the areas sit side by side, and `tabs` for the leaves (the groups that actually hold panels). Outside presets
you rarely call it: a saved layout is already a full `DockTree`.

## Parameters

`col(...items)` takes any number of `[weight, child]` pairs, top to bottom. `weight` is a relative share of the
height, not pixels: `[.7, a], [.3, b]` and `[7, a], [3, b]` mean the same. The weights are scaled to sum 1 when the
layout is built (`fromTree`). `child` is a `tabs(...)`, a `row(...)` or another `col(...)`.

## Returns

A `TreeSpec` of `{ t: "col", kids, sizes }`. Nothing is created in the DOM and the arguments are not modified.

## Example

```ts
import { col, row, tabs } from "march/ui";

// Files on the left; on the right the editor above a console and a problems list.
const main = {
  title: "Main",
  tree: () => row(
    [0.25, tabs("files")],
    [0.75, col([0.7, tabs("editor")], [0.3, tabs(["console", "problems"], { active: "console" })])],
  ),
};
```

## Common mistakes

- Passing children without a weight: each item must be a `[weight, child]` pair.
- Nesting a `col` directly in a `col`: it works, but `normalize` flattens it, so the nested weights are multiplied into
  the parent's.
- Expecting `col` to be a layout component: it only describes a tree; `<DockLayout presets={...}>` draws it.
