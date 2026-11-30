`tabs` writes a **tab group** (one leaf) in a preset tree for `DockLayout`: one or more panel ids that share one area
and are switched with tabs. It is the only builder that names panels; `row` and `col` only arrange groups. It returns
plain data (a `TreeSpec`) and has nothing to do with the `Tabs` component.

## When to use

Use it for every area of a preset: `tabs("editor")` is a group with one panel (a single panel is a group too, with one
tab), `tabs(["console", "problems"])` puts two panels in one group. For a real tab strip in your own page use the
`Tabs` component instead.

## Parameters

- `panels`: a panel id or an array of ids, the same ids as `DockPanel.id`.
- `options.active`: the id shown first; default the first id.
- `options.collapsed`: start as a strip (default `false`). Not every group can start collapsed: `normalize` opens the
  first group if all of them are.

## Returns

`{ t: "tabs", panels, active, collapsed }`. A string is wrapped in an array; the arguments are not modified.

## Example

```ts
import { row, col, tabs } from "march/ui";

// The inspector starts folded to a strip on the right.
const tree = () => row(
  [0.7, col([0.75, tabs("editor")], [0.25, tabs(["console", "problems"], { active: "problems" })])],
  [0.3, tabs("inspector", { collapsed: true })],
);
```

## Common mistakes

- Using an id that is not in `panels`: `restoreLayout` and `presetLayout` drop unknown ids, and the group disappears if
  none is left.
- Listing the same panel in two groups: only the first is kept.
- Confusing it with the `Tabs` component; this one is data for a layout tree.
