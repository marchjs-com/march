`binsOf(values, options?)` computes the bins of a histogram: equal-width ranges `[x0, x1)` that cover your values and
sit on round numbers. `Histogram` uses it internally; you call it when you need the same bins without the chart: a
table of ranges, a canvas drawing, a server report that must match what the chart shows, or a test. Pair it with
`countBins` to count the values that fall in each bin.

## When to use

- Grouping raw numbers into ranges ("0–5 min", "5–10 min") for a table or a list.
- Drawing your own histogram (SVG, canvas) with the same thresholds as `Histogram`.
- Not for categories you already have: group those with `groupRows` / `aggregate` from `march/data`.

## Parameters

- `values` — the numbers to bin (`readonly number[]`). Only their minimum and maximum matter for the bins.
- `options` (optional):
  - `count` — about how many bins. Default: Sturges' rule, `ceil(log2(n) + 1)`. The range is rounded to nice ticks
    with roughly this many steps, so the result can have a few more or fewer.
  - `width` — an exact bin width; wins over `count`. Bins then start at a multiple of the width (or at `domain[0]`
    when a domain is given).
  - `domain` — `[min, max]` to bin instead of the values' own range. The end is still rounded outward to whole bins.

## Returns

An array of `{ index, x0, x1 }`, ordered from the lowest. Every bin has the same width; `x0` of a bin is `x1` of the
previous one; values are rounded to 12 significant digits so `0.1 + 0.2` artefacts do not appear in labels. The last
bin is meant to include its upper edge (that is how `countBins` counts). It returns `[]` when there are no values and no
domain, at most 500 bins, and when all values are equal a single bin that starts at that value.

## Example

```tsx
import { binsOf, countBins } from "march/charts";

const minutes = [1, 2, 3, 7, 9, 12, 18, 23];

binsOf(minutes);
// [{ index: 0, x0: 0, x1: 5 }, { index: 1, x0: 5, x1: 10 }, … { index: 4, x0: 20, x1: 25 }]

binsOf(minutes, { width: 10 });
// [{ x0: 0, x1: 10 }, { x0: 10, x1: 20 }, { x0: 20, x1: 30 }]

// a plain table that matches the Histogram on the same page
function DurationTable(props: { values: number[] }) {
  const bins = () => binsOf(props.values, { width: 5 });
  const counts = () => countBins(props.values, bins());
  return <table>
    <tbody>{bins().map((b, i) => <tr><td>{b.x0}–{b.x1} min</td><td>{counts()[i]}</td></tr>)}</tbody>
  </table>;
}
```

## Common mistakes

- Expecting exactly `count` bins: the count is a target for round thresholds; use `width` for exact control.
- Expecting `domain: [0, 97]` to end at 97: the last edge is rounded up to a whole bin (100 here).
- Passing strings (from a CSV or a form): they are compared as text, so `["9", "10", "100"]` gives one nonsense bin.
  Convert with `Number` first (`NaN` values are ignored).
- Using bins of one data set to count another with a wider range: values outside the first bin and past the last edge
  are not counted by `countBins`.
