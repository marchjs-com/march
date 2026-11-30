`linearFit(points)` finds the straight line that fits a cloud of `[x, y]` points best, by ordinary least squares, and tells
you how well it fits. `ScatterChart` uses it for its `trend` line; you can call it yourself to show the slope in text,
to predict a value, or to test whether two measures move together.

## Parameters

- `pts` — an array of `[x, y]` pairs of numbers. The pairs should be finite; the function does not filter `NaN`.

## Returns

`null` when there are fewer than two points, or when every x is the same (a vertical cloud has no slope). Otherwise an
object:

- `slope` — how much y changes when x grows by 1.
- `intercept` — the y of the line at x = 0. The line is `y = slope × x + intercept`.
- `r2` — the coefficient of determination, from 0 to 1: the share of the variation of y that the line explains. 1 means
  the points lie exactly on a line; near 0 means the line explains almost nothing. If all y are equal it is 1.
- `n` — the number of points used.

## Example

```ts
import { linearFit } from "march/charts";

const spend = [[10, 120], [20, 180], [30, 260], [40, 310]] as const;
const fit = linearFit(spend);

if (fit) {
  console.log(fit.slope.toFixed(1));           // 6.5  (each extra 1 of spend adds about 6.5 sales)
  console.log(fit.r2 > 0.9 ? "strong" : "weak"); // strong
  const forecast = fit.slope * 50 + fit.intercept; // predict for a spend of 50
}

linearFit([[1, 2]]);             // null (one point)
linearFit([[3, 1], [3, 5]]);     // null (no spread in x)
```

## Common mistakes

- Treating `r2` as proof of cause: a strong fit only says the two move together.
- Using it with time values: pass numbers (for example milliseconds); the slope is then per millisecond.
- Forgetting the `null` case before reading `slope`.
