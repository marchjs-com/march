`aggregates(rows, list)` computes several `aggregate()` results over the same rows in one call and returns them as an
object keyed by name: `{ total: 240, orders: 3, avgPrice: 80 }`. It is what a group header or a table footer needs:
a handful of figures about one set of rows.

## When to use

- A footer or summary strip with several numbers over the same rows.
- A single number: `aggregate(rows, value, kind)` directly.
- Figures per group: `groupRows` calls this for every group when you pass `aggregates` in its options, and puts the
  result on each header (`header.aggregates`).

## How it works

For each entry of `list` it runs `aggregate(rows, entry.value, entry.aggregate)` and stores the result under
`entry.key`. The entries are `GroupAggregate` objects:

- `key` — the name in the result object (also the column key in a grid).
- `value` — `(row) => unknown`, what to read from each row.
- `aggregate` — `"sum" | "avg" | "min" | "max" | "count" | "distinct"` or `(values, rows) => result`.

An empty or omitted `list` returns `{}`. Each figure follows the rules of `aggregate` (non-numeric values skipped, `null`
when nothing numeric is left). Nothing is reactive: wrap the call in a `computed` if `rows` is a signal.

## Parameters

- `rows` — the rows to summarise.
- `list` — the aggregates to compute. Default: none.

## Returns

`Record<string, unknown>`: key → result.

## Example

```ts
import { aggregates } from "march/data";

const rows = [
  { sku: "A", price: 10, qty: 3 },
  { sku: "B", price: 25, qty: 1 },
];

const footer = aggregates(rows, [
  { key: "lines", value: (r) => r.sku, aggregate: "count" },
  { key: "units", value: (r) => r.qty, aggregate: "sum" },
  { key: "avgPrice", value: (r) => r.price, aggregate: "avg" },
  { key: "revenue", value: (r) => r.price * r.qty, aggregate: "sum" },
]);
// { lines: 2, units: 4, avgPrice: 17.5, revenue: 55 }
```

## Common mistakes

- Using the same `key` twice: the later entry overwrites the earlier one.
- Forgetting that `"count"` ignores `value` and counts rows.
