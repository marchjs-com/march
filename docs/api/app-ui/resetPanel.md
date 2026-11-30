`resetPanel(layout, def, defs)` sends **one panel back to its default place**, the one its `place` describes, and leaves
everything else as the user arranged it. It is the "Reset panel" entry of the panel menu.

## When to use

When a user lost a panel somewhere odd (dragged into another group, folded away) and wants it back. To reset the whole
layout use a preset (`presetLayout`) instead.

## Parameters

- `layout`: the `DockTree`. Not changed.
- `def`: the `PanelDef` of the panel to reset.
- `defs`: all panel definitions (the panels near which `def` may be placed must be among them), because `addMissing` places
  the panel again from them.

## Returns

A new `DockTree`. The panel is taken out of its group, a maximize is ended, and `addMissing` puts it where `def.place`
says (a tab near another panel, a split beside it, or the right edge). If the panel is the only one in the layout, the
same `layout` comes back; an unknown panel is simply added. Emptied groups disappear. `def` must be in `defs`, otherwise the panel is not put
back.

## Example

```ts
import { resetPanel, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "editor" },
  { id: "console", place: { near: "editor", zone: "bottom", size: 0.3 } },
];

// The user dragged the console far away; send it home.
layout = resetPanel(layout, defs[1]!, defs);
```

## Common mistakes

- Passing a `def` that is not in `defs`: the panel vanishes from the layout.
- Expecting the panel's old size or collapsed state to remain: it takes the sizes and flags from `place`.
