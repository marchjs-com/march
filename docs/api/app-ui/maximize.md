`maximize(layout, groupId)` **toggles a group to fill the whole workspace**. The other groups stay in the tree and keep
their sizes, but are hidden while one group is maximized; calling it again on the same group brings everything back.
At most one group is maximized at a time (`layout.max`).

## When to use

For a "maximize panel" button or key. For a focus mode that leaves strips so the user can still jump around use
`focusOnly`; to fold a group away use `collapseGroup`.

## Parameters

- `layout`: the `DockTree`.
- `groupId`: the group's id.

## Returns

A new `DockTree` in which `max` is the group's id, or `null` when it already was the maximized group (the toggle). A
collapsed group is opened first. The same `layout` if the id is unknown or not a group.

## Example

```ts
import { maximize, groupOf } from "march/app-ui";

const g = groupOf(layout, "editor")!;
const filled = maximize(layout, g.id);
console.log(filled.max === g.id);          // true
console.log(maximize(filled, g.id).max);   // null: back to the normal layout
```

## Common mistakes

- Calling it with a panel id: it wants a group id.
- Assuming other panels are unmounted or lose state: they are only hidden.
