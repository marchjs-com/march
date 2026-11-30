`aggregate(rows, value, kind)` boils a list of rows down to one number (or one result): the total of an amount column,
an average score, the highest price, how many rows there are. It is a pure function with no DOM and no signals, used
behind DataGrid group headers and footers and handy for charts and reports.

## When to use

- One result from a list of rows: `aggregate(orders, (o) => o.total, "sum")`.
- Several results at once, keyed by name: `aggregates(rows, [...])`.
- Rows split into groups with a header per group: `groupRows(rows, levels, { aggregates })`.
- A reactive total: wrap it in a `computed` (`const $sum = aggregate($rows, …)` in compiled code), since the function
  itself does not track anything.

## How it works

`value(row)` extracts the thing to measure from each row. Then, by `kind`:

- `"count"` — number of rows (empty values included).
- `"distinct"` — how many different values `value` returned (compared as a `Set`, so two equal `Date` objects count as two).
- `"sum"`, `"avg"`, `"min"`, `"max"` — numeric. Numbers are used as they are, numeric strings are converted, `Date`
  becomes its timestamp. `null`, `undefined`, `""` and anything that is not a finite number are **skipped** (they do not
  count as zero in an average). If nothing numeric remains, the result is `null`.
- A function `(values, rows) => result` — your own aggregate; it gets the extracted values and the rows.

## Parameters

- `rows` — the list to measure (read-only; not changed).
- `value` — `(row) => unknown`, which part of a row to read.
- `kind` — `"sum" | "avg" | "min" | "max" | "count" | "distinct"` or a function.

## Returns

A number for the built-ins (`null` when there are no numeric values), or whatever your function returns.

## Example

```ts
import { aggregate } from "march/data";

const orders = [
  { customer: "Ada", total: 120, paid: true },
  { customer: "Bo", total: 80, paid: false },
  { customer: "Ada", total: "40", paid: true },
];

aggregate(orders, (o) => o.total, "sum");        // 240 ("40" is converted)
aggregate(orders, (o) => o.customer, "distinct"); // 2
// your own: the share of paid orders
aggregate(orders, (o) => o.paid, (v) => v.filter(Boolean).length / v.length); // 0.666…
```

## Common mistakes

- Expecting `0` for an empty list: numeric aggregates return `null`; use `?? 0`.
- Using `distinct` on dates: pass a primitive (`d.getTime()`).
