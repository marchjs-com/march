`computeRects(layout, area, opts?)` turns a layout tree into **pixels**. Given the box the workspace may use, it
computes the rectangle of every open group, every collapsed strip, every splitter between open neighbours, and the pixel
size of each split. It is pure (no DOM), so it works in tests and on a server, and it is the base `DockLayout` draws from.

## When to use

When you draw or test a layout yourself, or need positions for `hitTest` and `resizeSplit` (both take its result).
`DockLayout` calls it on every resize and change.

## Parameters

- `layout`: the `DockTree`.
- `area`: `{ x, y, w, h }` the workspace box in px. `DockLayout` passes its own size minus `METRICS.inset` on each side.
- `opts`: `RectOptions`: any of `gap`, `strip`, `header`, `edge`, `inset` (override `METRICS`) and `mins`, a map of
  panel id to `[w, h]` minimums (default `[120, 80]`; a group's minimum is its largest panel's, plus `header` in height).

## Returns

`Rects`:

- `area`: the box you gave.
- `groups`: group id to `Rect` of the open groups.
- `strips`: one `StripRect` per collapsed child: `{ id, mode, rect, groups, panels }`. A collapsed branch is one strip
  that lists its panels. `mode` is `"vertical"` in a row, `"horizontal"` in a col.
- `splitters`: `{ key, split, a, b, axis, rect }`, only between two open neighbours (a collapsed child in between does not
  get one). `a` and `b` are child indexes for `resizeSplit`.
- `splits`: split id to `{ axis, px, min }`: pixels and minimums of the open children by index.

Space is taken in this order: gaps, strips, then `allot` shares the rest by weight, keeping minimums.

## Example

```ts
import { computeRects, hitTest, resizeSplit } from "march/app-ui";

const rects = computeRects(layout, { x: 8, y: 8, w: 1184, h: 684 }, { mins: { editor: [300, 200] } });
const first = rects.splitters[0];
// Drag the first splitter 40 px to the right.
const wider = first && resizeSplit(layout, first.split, first.a, first.b, 40, rects);
const hit = hitTest(rects, 400, 300);
```

## Common mistakes

- Using different options in `computeRects` and `hitTest`/`resizeSplit`: use the same `Rects` and the same metrics.
- Expecting maximize to change the result: `layout.max` is for the caller to draw; the rectangles are those of the normal
  layout.
- Giving an `area` with a negative size: it is treated as 0.
