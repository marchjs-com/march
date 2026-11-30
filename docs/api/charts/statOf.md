`statOf` computes one summary number of a series: its average, median, minimum or maximum. Charts use it to draw reference
lines such as "average 42" across a plot; you can use it to place your own lines or to print the figure.

## When to use

- A horizontal reference line at the average or median of a series, or labelling the minimum and maximum.
- Other statistics (percentiles, standard deviation): compute them yourself.

## How it works

It ignores `null`, `undefined` and non-finite values (`NaN`, `Infinity`) before computing, so gaps in a series do not break
the result. For `"min"` and `"max"` it returns the smallest and largest remaining value; `"average"` is the arithmetic mean;
`"median"` is the middle value of the sorted numbers, or the mean of the two middle ones when the count is even. If no
numbers remain it returns `null`. The input array is not changed.

On a chart you usually do not call it yourself: put `{ y: "average" }` in the chart's reference marks and the chart does it
for the visible series, with a translated label ("Average 42").

## Parameters

- `vals` — numbers, with `null` / `undefined` allowed.
- `s` — `"average"`, `"median"`, `"min"` or `"max"`.

## Returns

`number | null`.

## Example

```ts
import { statOf } from "march/charts";

const latency = [120, 95, null, 310, 88, 101];

statOf(latency, "average"); // 142.8
statOf(latency, "median");  // 101
statOf(latency, "min");     // 88
statOf([null, NaN], "max"); // null
```

## Common mistakes

- Treating the result as always a number: `null` for an empty series.
- Expecting `null` entries to count as 0: they are skipped.
