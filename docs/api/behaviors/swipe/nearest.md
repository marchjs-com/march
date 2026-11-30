`nearest(points, target)` returns the value in a list that is closest to a number. In a gesture it is the snap: you have the
resting places of a sheet or a slider and a position the user ended near, and you need the stop to settle on.

## When to use

- Snapping a sheet, a slider thumb or a carousel to a fixed set of stops after a release: **nearest**, usually fed with the result of
  **fling**.
- Rounding to the closest of any list of numbers (a list of allowed sizes, zoom levels).
- Equal steps (a multiple of 10): plain `Math.round(x / 10) * 10` is simpler.

## Parameters and returns

- `points`: a non-empty read-only list of numbers. The list does not have to be sorted.
- `target`: the number to compare with.

It returns the element of `points` whose distance to `target` is the smallest; for two equally near values, the earlier one in
the list wins. The result keeps the type of the list, so with a tuple of literals (`[0, 200, 400] as const`) it is typed
as one of them. It does not change the list. An empty list is a mistake: the function throws because there is no value to
start from.

## Example

```ts
import { nearest, fling } from "march/behaviors/swipe";

const stops = [0, 200, 400] as const;

nearest(stops, 130);   // 200
nearest(stops, 100);   // 0: a tie goes to the earlier entry
nearest(stops, -50);   // 0
nearest(stops, 999);   // 400

// after a release at 150 px with speed 0.8 px/ms: 150 + 128 = 278 → 200
const target = nearest(stops, fling(150, 0.8));
```

## Common mistakes

- Passing an empty array; guard it first.
- Expecting it to move the element: it only returns the number, animate to it yourself.
