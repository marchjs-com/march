`expandAll(layout)` **opens every collapsed group** at once: all strips become normal groups again. `DockLayout` uses it
for the "Open all panels" command and `DockApi.expandAll`.

## When to use

When the user wants to see everything again, for example after a focus mode. To open one group use `restoreGroup` or
`reveal`.

## Parameters

- `layout`: the `DockTree`. Not changed.

## Returns

A copy with `collapsed = false` on every group. It does not end a maximize (`max` is kept) and it ignores stored pixel
sizes: the groups get their share by weight.

## Example

```ts
import { expandAll, groups } from "march/app-ui";

const all = expandAll(layout);
console.log(groups(all.root).every((g) => !g.collapsed)); // true
```

## Common mistakes

- Expecting a maximized group to shrink back: use `maximize` on it to toggle.
- Expecting the stored `px` sizes to be applied: only `restoreGroup` with `geo` does that.
