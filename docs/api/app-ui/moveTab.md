`moveTab(layout, panel, index)` **reorders tabs**: the panel moves to position `index` inside its own group. It is
`movePanel` with the group and zone filled in, so dragging a tab between two neighbours in the same tab bar and the
keyboard shortcut (Ctrl+Shift+arrow) both end here.

## When to use

For changing the tab order inside one group. To move a panel to another group or side, use `movePanel`.

## Parameters

- `layout`: the `DockTree`.
- `panel`: the panel id.
- `index`: the final position of the tab in its group, 0 for first. It is clamped to the range of the group, so a
  large number puts the tab last.

## Returns

A new layout. The same `layout` is returned if the panel is unknown. The group's active tab does not change.

## Example

```ts
import { moveTab, groupOf } from "march/app-ui";

let layout2 = moveTab(layout, "console", 0); // "console" becomes the first tab of its group
console.log(groupOf(layout2, "console")?.panels);
```

## Common mistakes

- Assuming the layout is changed in place.
- Using an index larger than the list to mean "end": it works (it is clamped), but then `panels.length - 1` says it better.
