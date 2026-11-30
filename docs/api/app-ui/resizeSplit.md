`resizeSplit(layout, splitId, a, b, delta, rects)` is **dragging a splitter**: it moves `delta` pixels from one child of a
split to its neighbour and returns the new layout. All other children keep their size.

## When to use

For a pointer drag or keyboard step on a splitter. `DockLayout` calls it with the data of the splitter that was grabbed;
call it yourself for a "make this wider" command.

## Parameters

- `layout`: the `DockTree`.
- `splitId`: the split's id (`SplitterRect.split`).
- `a`, `b`: indexes of the two open children on either side of the splitter (`SplitterRect.a` and `b`).
- `delta`: pixels to give to `a` (positive grows `a` and shrinks `b`, negative the opposite).
- `rects`: the `Rects` from `computeRects` **for this same layout**; it holds the current pixels and the minimums.

## Returns

A new layout in which the weights of `a` and `b` are changed (their sum stays the same). Each child keeps its minimum
size: the result is clamped. The same `layout` is returned when the split or children are unknown in `rects`.

## Example

```ts
import { computeRects, resizeSplit } from "march/app-ui";

const area = { x: 8, y: 8, w: 1000, h: 600 };
let rects = computeRects(layout, area);
const bar = rects.splitters[0]!;
// Pointer moved 25 px to the right since the drag started.
layout = resizeSplit(layout, bar.split, bar.a, bar.b, 25, rects);
rects = computeRects(layout, area); // measure again before the next move
```

## Common mistakes

- Reusing old `rects` after the layout changed: recompute after each result.
- Passing a node's index among all children when it is not the open child index the splitter reports: take `a` and `b`
  from the splitter.
- Adding the drag distance on every move event: `delta` is relative to the `rects` you give, not to the previous move.
