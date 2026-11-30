`windowed(rows, n)` keeps the newest `n` items of an array and returns a new array. It is the small helper that stops a
live data signal from growing forever: every time a new reading arrives you append it and trim the front in one
expression.

## When to use

- A live feed (sensor, price ticks, log lines) that is pushed into a signal and drawn by a chart: trim it so memory and
  drawing cost stay constant.
- You only want the chart to look at the latest part but keep all the data: leave the data alone and give the chart the
  `window` prop instead (see **windowRange**).

## How it works

Pure and non-mutating. If `rows.length` is greater than `n`, it returns `rows.slice(rows.length - n)`: the last `n`
items, in order. Otherwise it returns a copy (`rows.slice()`) of the whole array. Either way the result is a new array,
which matters in March: a signal only notifies when you set a different value, and assigning a fresh array makes the
chart update.

## Parameters

- `rows` — the array, oldest first.
- `n` — how many of the newest items to keep. It is not validated: use a positive number (`0` would return an empty
  array, a negative value does not behave as a limit).

## Returns

A new array of at most `n` items, the newest ones, order unchanged.

## Example

```tsx
import { LineChart } from "march/ui";
import { windowed } from "march/charts";

type Reading = { t: number; c: number };

function LiveTemperature(props: { feed: { subscribe(fn: (p: Reading) => void): () => void } }) {
  let $rows: Reading[] = [];
  // each reading is appended, then the array is cut to the newest 200 rows
  props.feed.subscribe((p) => { $rows = windowed([...$rows, p], 200); });
  return <LineChart data={$rows} x="t" y="c" animate={false} />;
}
```

## Common mistakes

- Using `$rows.push(p)` and then `windowed($rows, 200)` without assigning the result: `windowed` does not change the
  array you pass.
- Trimming data you still need (for a zoomed-out view or an export): trim only when old rows are really not needed.
- Expecting `n` to be a time span: it counts items. For "the last 30 seconds" use the chart's `window={{ ms: 30000 }}`.
