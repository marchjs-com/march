`singleLayout(defs, active?)` is the **simplest layout**: every panel in one tab group, nothing split. It is what you
use as a fallback when there is no preset and no saved layout, and it is what the narrow (phone) mode looks like.

## When to use

As the last fallback after `restoreLayout` or `presetLayout` return `null`, or as the starting point you then edit with
`movePanel`.

## Parameters

- `defs`: `PanelDef[]`: the panels, in tab order.
- `active`: the panel id to show first; if it is not in `defs`, or omitted, the first panel is used.

## Returns

A new `DockTree` with one group holding all panels. For an empty `defs` it is a single empty group.

## Example

```ts
import { singleLayout, movePanel, groupOf } from "march/app-ui";

const defs = [{ id: "files" }, { id: "editor" }, { id: "console" }];
let layout = singleLayout(defs, "editor");

// Then split the console to the bottom.
layout = movePanel(layout, "console", groupOf(layout, "editor")!.id, "bottom");
```

## Common mistakes

- Expecting it to follow `place` of the definitions: it ignores them. Use `addMissing` for that.
- Passing an `active` that is not a panel id: it silently falls back to the first.
