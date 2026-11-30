`allot(avail, weights, mins)` is the **space-sharing rule** of the dock: it divides `avail` pixels among children by
their weights, but never gives a child less than its minimum size, and returns whole pixels that add up exactly. It is
the core of `computeRects`.

## When to use

Use it when you lay out something on the same principle without the whole model (a custom splitter, a panel list).
Normally call `computeRects`, which calls it for every split.

## Parameters

- `avail`: pixels to share (negative counts as 0).
- `weights`: the relative share of each child. Zero or negative weights count as 0.001, so a child never vanishes.
- `mins`: the minimum pixels of each child, same length and order as `weights`.

## Returns

An array of integers, one per child. A child whose share would fall below its minimum gets exactly the minimum, and the
rest is shared by weight among the others (repeated until stable). If the minimums together are more than `avail`, they
shrink in proportion and the weights are ignored. Rounding: values are floored and the leftover pixels go to the last
children first, so the sum always equals `avail` (rounded).

## Example

```ts
import { allot } from "march/app-ui";

allot(100, [1, 1], [0, 0]);   // [50, 50]
allot(100, [1, 3], [40, 0]);  // [40, 60]: the first child is held at its minimum
allot(10, [1, 1, 1], [0, 0, 0]); // [3, 3, 4]: the odd pixel goes to the last
allot(50, [1, 1], [40, 40]);  // [25, 25]: the minimums do not fit, so they shrink together
```

## Common mistakes

- Passing arrays of different length: `mins[i]` is read for every weight.
- Forgetting to take gaps out of `avail` first: `computeRects` removes the gaps and strips before calling it.
