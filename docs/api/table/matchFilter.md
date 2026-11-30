`matchFilter(row, col, value)` tells whether one row passes one column's filter. It is the single rule the table applies
when it filters in the browser, so you get the same result in your own code: a custom list, a count of how many rows a
filter would keep, a test. It understands the five filter kinds, a custom `filterFn` and the column's `options` labels.

## When to use

- Testing one row against a filter: **matchFilter**.
- Filtering a whole table: let `createTable` / `<Table>` do it (rows you give are filtered, sorted and paged for you).
- Checking many rows against the same filter in your own loop: this recomputes the filter's bounds on every call; if
  performance matters, filter through a table state.
- Deciding whether a filter is on at all (a chip, a "clear" button): `isEmptyFilter()`. `matchFilter` itself lets every row
  through for an empty value.

## Parameters

- `row` - the row.
- `col` - the column definition: its `filter` kind (`true` means text; no filter is treated as text), `options`, and the
  optional `filterValue(row)` (what to test instead of the cell's raw value) and `filterFn(row, value)` (your own test:
  when present it decides everything).
- `value` - the filter value, in the shape the control produces. An empty value (`isEmptyFilter`: `""`, `null`, `[]`, a range
  with blank ends) is no filter: every row passes. A column's own `filterFn` is the exception, it gets the value as is.

## Returns

`true` when the row passes. By kind:

- `range`: the cell's number lies between `min` and `max` (either may be missing). A row with no number fails.
- `dateRange`: the cell's calendar day (local) lies between `from` and `to`, compared as `YYYY-MM-DD`. A row with no date fails.
- `select`: the cell equals one of the chosen values, or equals it as text; a cell holding an array passes when any item
  matches.
- `bool`: the cell's truthiness equals the filter (`true` or `"true"` means yes).
- text (the default): the folded text of the cell (or of its option label) contains the folded filter text. Folding
  ignores case, accents and the Turkish dotted / dotless i.

## Example

```ts
import { matchFilter } from "march/table";

const orders = [
  { id: 1, total: 20, status: "open", placed: "2025-03-02" },
  { id: 2, total: 80, status: "paid", placed: "2025-04-11" },
];

matchFilter(orders[0], { key: "total", filter: "range" }, { min: 10, max: 50 });        // true
matchFilter(orders[1], { key: "total", filter: "range" }, { min: 10, max: 50 });        // false
matchFilter(orders[1], { key: "status", filter: "select" }, ["paid", "late"]);          // true
matchFilter(orders[0], { key: "placed", filter: "dateRange" }, { from: "2025-04-01" }); // false

const shown = orders.filter((o) => matchFilter(o, { key: "status", filter: "text" }, "PAI")); // case-insensitive
```

## Common mistakes

- Expecting an empty value to filter something out: it is no filter and every row passes. Use `isEmptyFilter` to know
  whether a filter is on.
- A column with no `filter` kind: it is treated as text, not as "no filter".
- A `filterFn` that ignores the row's missing fields: it replaces the built-in rule completely.
