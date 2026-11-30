`zoneRects(r, header?)` splits a group's rectangle into the **five drop zones** a tab can be dropped on: `left`,
`right`, `top`, `bottom` and `center`. A side zone docks the panel beside the group (a new split), `center` adds it as
a tab. `hitTest` uses these same rectangles, so what you draw with `zoneRects` is what a drop will do.

## When to use

To draw the drop preview or highlight of your own drag UI, or to test the zone logic. The header area is not part of the
zones (a drop there is the tab bar).

## Parameters

- `r`: the group's `Rect` (`rects.groups[id]`).
- `header`: height of the tab bar to skip at the top (default `METRICS.header`, 33).

## Returns

`Record<Zone, Rect>`. Below the header, `left` and `right` are the outer quarters of the width at full height. `top` and
`bottom` are the top and bottom quarters of the height between them. `center` is the middle half in both directions.
The zones do not overlap.

## Example

```ts
import { zoneRects, computeRects } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 1000, h: 600 });
const [id, r] = Object.entries(rects.groups)[0]!;
const zones = zoneRects(r);
// For r = { x: 0, y: 0, w: 400, h: 333 }: left is { x: 0, y: 33, w: 100, h: 300 }.
highlight(zones.left);
```

## Common mistakes

- Using the zones for the whole rectangle: the top `header` pixels are not in them.
- Passing a different `header` than the one used in `hitTest`/`computeRects`.
