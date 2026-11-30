`niceTicks` takes the smallest and largest value of your data and returns a tidy axis for it: the domain rounded outwards to
round numbers, the step, and the tick values. For data from 3 to 97 you get 0 to 100 in steps of 20, instead of an axis that
starts at 3 and ends at 97 with ticks at awkward places.

## When to use

- Setting the domain of a value axis so that bars or lines never touch the edge and the ticks are readable.
- Only a step: **niceStep**. Ticks inside an existing scale: `scaleLinear(...).ticks()`; a scale on the rounded domain:
  `scaleLinear(...).nice()` (which calls this).

## How it works

1. A non-finite `min` or `max` falls back to `0` and `1`. If `min > max` they are swapped.
2. If both are equal there is no span: for 0 the range becomes 0 to 1; otherwise it widens by 10% of the value on each side
   so you do not get a zero-height axis.
3. `step = niceStep(max - min, count)`.
4. `min` is rounded down and `max` up to multiples of `step`, and the ticks run from the new `min` to the new `max`
   in `step`s. Values are rounded to 12 significant digits so ticks are exactly `0.3`, not `0.30000000000000004`.

`count` is the wanted number of intervals, not ticks; you get about that many.

## Parameters

- `min`, `max` — extremes of the data.
- `count` — wanted number of intervals (default 5).

## Returns

`{ min, max, step, ticks }`: the rounded domain, the step and the tick values (inclusive of both ends).

## Example

```ts
import { niceTicks, scaleLinear } from "march/charts";

const values = [3, 41, 97, 66];
const t = niceTicks(Math.min(...values), Math.max(...values), 5);
// { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] }

const y = scaleLinear([t.min, t.max], [200, 0]); // higher value, smaller y
const gridY = t.ticks.map((v) => y(v)); // [200, 160, 120, 80, 40, 0]
```

## Common mistakes

- Passing `NaN` from empty data: you silently get 0 to 1; check for empty data first.
- Forgetting that the domain grows: bars of 97 will not fill the axis; this is intentional.
