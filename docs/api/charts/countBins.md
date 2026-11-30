`countBins(values, bins)` counts how many of `values` fall into each bin of a list made by `binsOf`. Together they are
the two steps of a histogram (cut the range, then count), available without drawing anything: for a table of ranges,
an export, a server-side report, a test, or your own SVG / canvas drawing that must match `Histogram`.

## When to use

- After `binsOf`, to get the bar heights (counts) of a histogram.
- To count a second data set into the same bins as the first (a before / after comparison on equal ranges).
- Not for densities or running totals directly: compute them from the counts (`count / (n × width)`, a running sum),
  or let `Histogram` do it with `density` / `cumulative`.

## Parameters

- `values` — the numbers to count (`readonly number[]`).
- `bins` — the bins, as returned by `binsOf` (`{ index, x0, x1 }[]`). They must be equal-width and in order: the
  position of a value is computed from the first `x0`, the last `x1` and the number of bins, not by searching.

## Returns

An array of counts, one per bin, in the same order (`number[]`, same length as `bins`). A value `v` lands in the bin
with `x0 ≤ v < x1`; a value equal to the last `x1` counts in the last bin. Values below the first `x0` or above the last
`x1` are not counted, and neither are `NaN`s. With no bins it returns `[]`.

## Example

```tsx
import { binsOf, countBins } from "march/charts";

const before = [3, 4, 4, 6, 8, 9, 12];
const after = [2, 2, 3, 3, 4, 5, 7];

// one set of bins for both, so the counts compare range by range
const bins = binsOf([...before, ...after], { width: 2 });
const a = countBins(before, bins);
const b = countBins(after, bins);

countBins([0, 5, 10], binsOf([0, 10], { width: 5 }));
// [1, 2]: 0 is in [0, 5); 5 and 10 are in [5, 10] (the last edge is included)

function Comparison() {
  return <table>
    <thead><tr><th>Range</th><th>Before</th><th>After</th></tr></thead>
    <tbody>{bins.map((bin, i) => <tr><td>{bin.x0}–{bin.x1}</td><td>{a[i]}</td><td>{b[i]}</td></tr>)}</tbody>
  </table>;
}
```

## Common mistakes

- Building bins by hand with different widths (`[0, 1)`, `[1, 10)`): the counting assumes equal widths, so values land
  in the wrong bins. Use `binsOf`, or count unequal ranges with your own loop.
- Expecting values outside the bins to be clamped into the first or last bin: they are dropped. Bin all data sets
  together (as above) or give `binsOf` a `domain` that covers them.
- Summing the result and expecting `values.length`: out-of-range values and `NaN`s are not in the total.
