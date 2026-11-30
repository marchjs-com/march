`restoreGroup(layout, groupId, panel?, geo?)` **opens a strip**: the collapsed group gets its place back and is
normal again. It is the reverse of `collapseGroup`.

## When to use

When the user clicks a strip, or your command should show a group again. If you only know a panel and also want its tab
in front and other maximizes ended, use `reveal`, which calls this.

## Parameters

- `layout`: the `DockTree`.
- `groupId`: the group's id.
- `panel`: optional panel of that group to bring to the front; ignored if it is not in the group.
- `geo`: optional `{ area, opts }`. If the group stored a pixel size when it was collapsed (`collapseGroup` with `geo`)
  and `geo` is given now, the group gets that size back; the next open sibling (else the previous one) gives or takes
  the difference, within their minimum sizes. Without `geo`, its weight in the split is used.

## Returns

A new `DockTree`, normalized. If the id is unknown or not a group, the same `layout`.

## Example

```ts
import { restoreGroup, groupOf } from "march/app-ui";

const strip = groupOf(layout, "console")!;
const open = restoreGroup(layout, strip.id, "console", { area: { x: 8, y: 8, w: 1200, h: 700 } });
groupOf(open, "console")?.collapsed; // false
```

## Common mistakes

- Expecting it to end a maximize in another group: it does not; `reveal` does.
- Passing `geo` with a different `area` than the one drawn.
