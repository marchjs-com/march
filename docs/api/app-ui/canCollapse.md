`canCollapse(layout, groupId)` answers "may this group be folded into a strip?". The rule is that **at least one group
must stay open**, so it is `false` for the last open group. `DockLayout` uses it to disable the collapse button and menu
entry.

## When to use

Check it before showing a "collapse" control of your own, or before calling `collapseGroup` when you want to know
whether the call will do anything (`collapseGroup` returns the layout unchanged when this is `false`).

## Parameters

- `layout`: the `DockTree`.
- `groupId`: the id of the group, for example `groupOf(layout, "console")?.id`.

## Returns

`true` when some other group is open (not collapsed). An unknown id gives `true` when any group is open, because the
check is only about the others.

## Example

```ts
import { canCollapse, groupOf } from "march/app-ui";

const g = groupOf(layout, "console");
const showCollapse = !!g && !g.collapsed && canCollapse(layout, g.id);
```

## Common mistakes

- Treating `false` as "already collapsed": it means "the last open group"; check `group.collapsed` for that.
- Deciding on a stale layout: call it with the current one.
