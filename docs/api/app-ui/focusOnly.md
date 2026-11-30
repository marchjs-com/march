`focusOnly(layout, panel, geo?)` is the **focus mode**: the panel's group stays open (with the panel as front tab) and
every other group folds into a strip. The user keeps their way back through the strips.

## When to use

For a "focus on this panel" command (`DockApi.focusMode` uses it). The caller must keep the old layout to return to:
this function does not remember it. Restore it by loading the saved layout again, or call `expandAll`.

## Parameters

- `layout`: the `DockTree`.
- `panel`: the panel id to focus.
- `geo`: optional `{ area, opts }` so the sizes of collapsed groups are stored in pixels.

## Returns

A new `DockTree`. The same `layout` if the panel is unknown. A maximize is ended, and the group of the panel is opened if
it was collapsed. Groups that cannot be collapsed (the last open one) stay open, so the result always has the focused
group open.

## Example

```ts
import { focusOnly, expandAll } from "march/app-ui";

let before = layout;                  // keep it: focusOnly does not
let current = focusOnly(layout, "editor");
// ...later: leave the focus mode
current = before;                     // exact old layout back
// or just open everything again: current = expandAll(current);
```

## Common mistakes

- Expecting it to remember the previous layout.
- Expecting `expandAll` to restore sizes: it restores weights only unless you used `geo` and `restoreGroup`.
