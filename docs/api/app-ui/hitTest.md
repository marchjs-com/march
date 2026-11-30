`hitTest(rects, x, y, opts?)` answers, while a tab is being dragged, "**what would happen if I dropped here?**" It looks
at the pointer position and returns the drop target, the zone and the rectangle to highlight, or `null`.

## When to use

In your drag handler on every pointer move (`DockLayout` does exactly this), then pass `hit.target`, `hit.zone` to
`movePanel` on drop. The `rect` is the preview to draw.

## Parameters

- `rects`: the `Rects` from `computeRects` for the layout on screen.
- `x`, `y`: the pointer in the same coordinates as `rects.area`.
- `opts`: optional `edge`, `inset` and `header` overrides (as `METRICS`).

## Returns

A `Hit` `{ target, zone, rect, onTabs? }` or `null` outside everything. Checked in this order:

1. The thin band (`edge`) along the outer border of the area (also `inset` px outside it): `target` is `ROOT`, `zone` the
   nearest side, `rect` a quarter of the workspace on that side.
2. A collapsed strip: the group of the strip, zone `"center"` (it joins as a tab).
3. A group: in its header, `zone: "center"` with `onTabs: true` (the caller may work out the tab index from the pointer);
   else the zone from `zoneRects`, with `rect` the half of the group the new panel would take (the whole group for
   `"center"`).

## Example

```ts
import { computeRects, hitTest, movePanel } from "march/app-ui";

let dragged = "console";
const area = { x: 8, y: 8, w: 1000, h: 600 };

function onMove(x: number, y: number) {
  const hit = hitTest(computeRects(layout, area), x, y);
  preview(hit?.rect ?? null); // draw or hide the highlight
}
function onDrop(x: number, y: number) {
  const hit = hitTest(computeRects(layout, area), x, y);
  if (hit) layout = movePanel(layout, dragged, hit.target, hit.zone);
}
```

## Common mistakes

- Using screen coordinates when `area` is relative to the workspace.
- Expecting tab insertion position from `hitTest`: for `onTabs` you measure the tab buttons yourself and pass `index`
  to `movePanel`.
- Forgetting `null` (pointer outside the workspace): drop nothing.
