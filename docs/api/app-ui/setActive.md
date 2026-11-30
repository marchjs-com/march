`setActive(layout, panel)` makes a panel's tab the **front tab** of its group. It changes nothing else: the group is not
opened, other groups are not touched, and a maximized state stays.

## When to use

Use it to switch the visible tab in your own code, for example when a "go to file" command picks a panel that is
already open. If the panel may be in a collapsed group or hidden by a maximized group, use `reveal` instead: it also
opens the strip and ends the other maximize. For a tab strip click `DockLayout` does this itself.

## Parameters

- `layout`: the `DockTree`. Not changed.
- `panel`: the panel id.

## Returns

A new `DockTree` (a copy, even if the panel is already active). If the panel is not in the layout, you still get a
copy and nothing in it is changed.

## Example

```ts
import { setActive, groupOf } from "march/app-ui";

const next = setActive(layout, "problems");
groupOf(next, "problems")?.active; // "problems"
```

## Common mistakes

- Expecting the panel to become visible: a collapsed or covered group stays so. Use `reveal`.
- Testing "unchanged" with `===`: this function always returns a copy.
