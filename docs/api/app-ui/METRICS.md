`METRICS` holds the fixed **pixel sizes** of the dock: the gap between areas, the width of a collapsed strip, the
height of a group's tab header, the width of the outer-edge drop band and the inset of the workspace. The geometry
functions read it as their defaults.

## When to use

Use it when you do your own geometry or drawing on top of the model: to size a custom strip, to leave room for the
header above a panel, or to pass changed values to `computeRects` and `hitTest` (both take a partial override). It is
frozen: you cannot change the shared defaults, you pass your own numbers instead.

## Value

A frozen `Metrics`: `{ gap: 6, strip: 28, header: 33, edge: 6, inset: 8 }`, all in px.

- `gap`: space between two neighbours, and the width of a splitter.
- `strip`: thickness of a collapsed strip.
- `header`: height of a group's tab bar; the content of a group starts below it.
- `edge`: width of the band at the outer border where a drop docks to the whole workspace.
- `inset`: the margin around the area; `DockLayout` leaves it free (it uses 8 on screen too).

## Example

```ts
import { METRICS, computeRects } from "march/app-ui";

// Bigger touch targets: a wider strip and gap, the other values kept.
const coarse = { strip: 36, gap: 10 };
const rects = computeRects(layout, { x: 8, y: 8, w: 1000, h: 600 }, coarse);

const contentTop = (groupId: string) => (rects.groups[groupId]?.y ?? 0) + METRICS.header;
```

## Common mistakes

- Assigning to a field: the object is frozen, so it fails (or is ignored). Pass options instead.
- Using different `header` in `computeRects` and `hitTest`/`zoneRects`: drop zones will not match what is drawn.
- Forgetting that `DockLayout` itself uses 36 and 10 for `strip` and `gap` on touch screens.
