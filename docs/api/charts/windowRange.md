`windowRange(n, xs, w)` answers one question for a live chart: given `n` rows and a window setting, which slice of the
rows should be drawn? It returns the first and last index to keep. Charts call it for their `window` prop; call it
yourself when you draw your own view of a growing series and want to follow the same rules.

## When to use

- You want the chart to show only the latest part of a growing series: set the chart's `window` prop and let the chart
  call this. You rarely need the function.
- You build a custom view (a table, a sparkline, your own canvas) that must show exactly the rows a chart shows.
- You want to cut the data itself, not just the view, so memory does not grow: use **windowed** on the array instead.

## How it works

It is a pure function: no signals, no side effects. The rows must be sorted by x ascending. The result is an inclusive
index pair `[a, b]`:

- no rows (`n` is 0): `[0, -1]`, an empty range (b is smaller than a);
- `w` is `null` / `undefined`: everything, `[0, n - 1]`;
- `w` is a number or `{ last: k }`: the last `k` rows. `k` is floored and at least 1; asking for more than exist keeps
  all of them;
- `w` is `{ ms: span }`: the rows whose x is within `span` of the newest x (`xs[n - 1]`); this is for time axes in
  milliseconds. When both `last` and `ms` are given, both limits apply and the stricter one wins.

`b` is always `n - 1`: a window only ever drops old rows, never new ones.

## Parameters

- `n` — how many rows there are.
- `xs` — the x value of each row (epoch ms or numbers), sorted ascending, at least `n` long. Only read for `ms`.
- `w` — the window: a number, `{ last?, ms? }`, or `null` / `undefined` for no window (the `WindowProp` type).

## Returns

`[a, b]`, inclusive indexes into the rows: `rows.slice(a, b + 1)`.

## Example

```ts
import { windowRange } from "march/charts";

const ticks = [{ t: 1000, v: 1 }, { t: 2000, v: 3 }, { t: 9000, v: 2 }, { t: 10000, v: 5 }];
const xs = ticks.map((r) => r.t);

windowRange(ticks.length, xs, 2);              // [2, 3]  the last two rows
windowRange(ticks.length, xs, { ms: 2000 });   // [2, 3]  rows within 2 s of the newest (10000)
windowRange(ticks.length, xs, null);           // [0, 3]  everything

const [a, b] = windowRange(ticks.length, xs, { last: 3 });
const visible = ticks.slice(a, b + 1);         // note the + 1: b is inclusive
```

## Common mistakes

- Forgetting that `b` is inclusive: use `slice(a, b + 1)`.
- Passing unsorted x values with `{ ms }`: the scan assumes the newest row is last.
- Expecting it to shrink your array: it only returns indexes. Use `windowed` to actually drop old rows.
