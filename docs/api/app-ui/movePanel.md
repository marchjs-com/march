`movePanel(layout, panel, target, zone, index?)` is the **drag and drop** of the dock as a pure function: it moves one
panel to another place in the layout and returns the new layout. It is what `DockLayout` calls when a tab is dropped,
and what you call for "move to the left of the editor" menu entries or tests.

## When to use

Use it for any move of a panel between groups or to a new split. To only reorder tabs within a group use `moveTab`; to
bring a panel forward without moving it use `setActive` or `reveal`.

## Parameters

- `layout`: the `DockTree`. It is not changed.
- `panel`: the panel id to move.
- `target`: a group id, or `ROOT` for the whole workspace.
- `zone`: `"center"` adds the panel as a tab of the target group; `"left" | "right" | "top" | "bottom"` splits the
  target and puts the panel in a new group on that side (with half of the room; on `ROOT`, 26%).
- `index`: tab position for `"center"`; default the end.

## Returns

A new `DockTree`, normalized. The **same** `layout` object is returned (so `===` tells "nothing happened") when: the
panel is unknown, the target is unknown or not a group, the panel is dropped on the centre of its own group without an
index, the panel is the only one of its group and is dropped beside it, or the layout is a single panel and the target
is `ROOT`. A drop on a **collapsed** group always joins it as a tab, whatever the zone. A side drop or a drop on
another group ends a maximized state.

## Example

```ts
import { movePanel, groupOf, ROOT } from "march/app-ui";

const editor = groupOf(layout, "editor")!;
// Split the editor group and put "console" under it.
let next = movePanel(layout, "console", editor.id, "bottom");
// Then pin "files" to the left edge of the whole workspace.
next = movePanel(next, "files", ROOT, "left");
```

## Common mistakes

- Passing a panel's id as `target`: the target is a group id (`groupOf(...).id`) or `ROOT`.
- Not using the returned layout: nothing is edited in place.
- Expecting `"center"` on `ROOT` to be a tab: it docks to the right.
