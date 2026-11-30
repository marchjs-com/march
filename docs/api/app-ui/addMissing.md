`addMissing(layout, defs)` **adds the panels a layout lacks**. A saved layout does not know a panel added in a newer
version of your app; this puts each new panel at the place its definition asks for, without disturbing the rest.

## When to use

After loading a saved layout (`restoreLayout` calls it for you), and when panels are added while the app runs
(`DockLayout` does it when its `panels` change). Use it directly to make a hand-built layout complete.

## Parameters

- `layout`: the `DockTree`. Not changed.
- `defs`: `PanelDef[]`: `id`, optional `min` and `place`. `place` is `{ near, zone, size, collapsed }`.

## Returns

A new, normalized `DockTree` that contains every panel in `defs`.

- With `near` (a panel already in the layout) and no `zone` (or `"center"`) the panel becomes a tab in `near`'s group;
  with a side `zone` it docks beside that group taking `size` of it (default 0.25).
- Without `near` the panel goes to the right edge, `size` of the room, and `zone` is ignored.
- `collapsed: true` makes the new group a strip.
- A panel whose `near` is itself missing waits until that one is placed; if none can be placed it goes to the right edge.
- If the layout has no panels, the first definition becomes the first group.

## Example

```ts
import { addMissing, singleLayout, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "editor" },
  { id: "outline", place: { near: "editor", zone: "right", size: 0.2 } },
  { id: "problems", place: { near: "editor" } }, // a tab next to the editor
];
let layout = singleLayout([{ id: "editor" }]);
layout = addMissing(layout, defs);
```

## Common mistakes

- Expecting it to remove panels: it only adds. `restoreLayout` drops unknown ones.
- A side `zone` with no `near`: it is ignored.
