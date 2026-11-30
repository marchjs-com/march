`reveal(layout, panel, geo?)` makes sure a panel can be **seen**: it opens the panel's strip if collapsed, brings its
tab to the front of its group, and ends another group's maximize. It is the "go to this panel" action behind
`DockApi.open`, command palette entries and "show file" buttons.

## When to use

When you want a panel visible whatever state the layout is in. If you only want the tab in front, `setActive` is
enough; to open a strip without choosing a tab use `restoreGroup`.

## Parameters

- `layout`: the `DockTree`.
- `panel`: the panel id.
- `geo`: optional `{ area, opts }`, passed to `restoreGroup` so a collapsed group gets its pixel size back.

## Returns

A new `DockTree`, normalized; the same `layout` if the panel is not in it. If the panel's own group is maximized the
maximize stays.

## Example

```ts
import { reveal, isCollapsed, groupOf } from "march/app-ui";

const next = reveal(layout, "console");
const g = groupOf(next, "console")!;
console.log(g.active === "console", isCollapsed(g)); // true false
```

## Common mistakes

- Using `setActive` and wondering why a collapsed panel is still folded.
- Not passing `geo` and then wondering why the size differs from the one before collapse.
