`boxStats(values, k?)` turns a list of numbers into the summary a box plot draws: count, minimum, quartiles, median,
maximum, mean, the two whisker ends and the outliers. `BoxPlot` calls it for every category; you call it yourself when
you want the same numbers elsewhere (a table next to the chart, an alert when the median passes a limit, a test).

## Parameters

- `values` — any list of numbers. Values that are not finite (`NaN`, `Infinity`) are ignored. The input array is not
  modified.
- `k` — how far the whiskers reach, as a multiple of the interquartile range (IQR = Q3 − Q1). Default `1.5`, the usual
  Tukey rule. Pass `Infinity` for whiskers at the minimum and maximum (no outliers). `0` puts the whiskers at the box.

## Returns

`null` when no value is finite; otherwise an object:

- `n` — how many finite values were used.
- `min`, `max` — smallest and largest value.
- `q1`, `median`, `q3` — quartiles, computed by linear interpolation between ranks (the method spreadsheets use).
- `mean` — the arithmetic mean.
- `low`, `high` — the whisker ends: the smallest and largest value that is not beyond `q1 − k × IQR` / `q3 + k × IQR`.
  They never lie inside the box.
- `outliers` — the values below `low` or above `high`, ascending.

## Example

```ts
import { boxStats } from "march/charts";

const waits = [4, 6, 7, 7, 9, 11, 14, 38];
const s = boxStats(waits);
if (s) {
  console.log(s.median);     // 8
  console.log(s.outliers);   // [38] - far beyond 1.5 x IQR above Q3
}

// Whiskers at the extremes: nothing counts as an outlier
boxStats(waits, Infinity)?.outliers; // []

// No usable values
boxStats([NaN]); // null
```

## Common mistakes

- Using the result without checking for `null`: an empty or all-`NaN` list returns `null`, not zeros.
- Treating `low` / `high` as the minimum and maximum: they are the whisker ends; `min` / `max` include the outliers.
