`lttb` reduces a long series to a few hundred points without changing how its line looks. A line chart of 100,000 samples
cannot show more points than the screen has pixels; drawing all of them only makes the page slow. `lttb` (Largest Triangle
Three Buckets, Steinarsson 2013) picks the points that matter visually: peaks, dips and turning points stay, flat stretches
thin out.

## When to use

- Time series with thousands of points (sensor data, prices, logs) drawn as a line or area: downsample to about two to four
  points per horizontal pixel, or fewer.
- Data you need to aggregate numerically (sums, averages): `lttb` does not average, it selects; use buckets of your own.
- Bar charts: bars represent every value; downsampling would hide data.

## How it works

The points (sorted by x) are split into `threshold - 2` buckets between the first and last point. In each bucket it keeps the
one point that makes the largest triangle with the previously kept point and the average of the next bucket, which is the
point that bends the line most. The first and the last point are always kept.

The result contains the same item objects as the input (references, not copies) in the original order, so your own fields
(timestamps, labels) are still there. If `threshold` is smaller than 3, or not smaller than the number of points, a copy of
the input is returned unchanged.

Points can be `[x, y]` pairs or `{ x, y }` objects; for any other shape pass `getX` and `getY`.

## Parameters

- `points` — the series, sorted by x.
- `threshold` — the number of points wanted (3 or more).
- `getX`, `getY` — accessors (default `p[0]` / `p.x` and `p[1]` / `p.y`).

## Returns

A new array with at most `threshold` of the original items.

## Example

```ts
import { lttb } from "march/charts";

type Sample = { at: number; temp: number };
const samples: Sample[] = Array.from({ length: 50_000 }, (_, i) => ({ at: i * 1000, temp: 20 + Math.sin(i / 300) * 5 + Math.random() }));

// 600 pixels wide: keep 600 points; the others add nothing visible
const shown = lttb(samples, 600, (s) => s.at, (s) => s.temp);
console.log(shown.length); // 600
```

## Common mistakes

- Unsorted x: the buckets are by position in the array, so the result is nonsense.
- Applying it to data with `null` gaps: gaps are not understood; clean or split the series first.
- Downsampling for a tooltip or table: use the full data there.
