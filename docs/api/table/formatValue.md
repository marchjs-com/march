`formatValue(row, col)` returns the text a table shows for one cell. It reads the cell's raw value (the column's `value`
getter, or `row[key]`) and turns it into something readable: a formatted number or date, the label of an option, "Yes" or
"No", a comma-separated list. `<Table>`, the card layout and the export all use it, so the screen and the CSV agree. You
call it yourself when you render a cell by hand and want the same text the table would show.

## When to use

- Inside a column's `render(row)`, to reuse the default text and add to it (a badge around the formatted value).
- In your own table markup or a report built from the same columns.
- Getting a cell's text from a running table: `table.format(row, key)` does the same and also accepts a column key.
- You only want the raw value: use `valueOf(row, col)` from the table state (`table.valueOf`).

## Parameters

- `row` — the row object.
- `col` — a column definition (`key`, optional `value`, `format`, `options`). A normalized column is not required.

## Returns

The display value, decided in this order (the first rule that applies wins):

1. `format` is a function: `format(value, row)`; its result is returned unchanged.
2. `format` is a string: the pipe of that name is applied (`"date"`, `"money"`, …, or one you registered).
3. `format` is an array `[pipe, ...args]`: the pipe is applied with the arguments (`["money", "EUR"]`).
4. The column has `options` and the value equals one of them: that option's label.
5. A boolean: "Yes" or "No" (translated).
6. An array: its items joined with `", "`.
7. A `Date`: the `date` pipe.
8. `null` or `undefined`: an empty string.
9. An object: `JSON.stringify`; anything else: `String(value)`.

The result is not always a string: a `format` function may return a node or a number, and the table renders it as is.

## Example

```tsx
import { formatValue, type Column } from "march/table";

type Order = { id: number; total: number; paid: boolean; tags: string[]; status: string };
const order: Order = { id: 7, total: 1234.5, paid: true, tags: ["gift", "rush"], status: "p" };

const total: Column<Order> = { key: "total", format: ["money", "EUR"] };
const status: Column<Order> = { key: "status", options: [{ value: "p", label: "Processing" }] };

formatValue(order, total);                          // "€1,234.50" (the active locale decides the look)
formatValue(order, status);                         // "Processing"
formatValue(order, { key: "paid" });                // "Yes"
formatValue(order, { key: "tags" });                // "gift, rush"

// in a custom cell: keep the default text, add a badge
const col: Column<Order> = {
  key: "status",
  options: [{ value: "p", label: "Processing" }],
  render: (row) => <span class="badge">{formatValue(row, { key: "status", options: col.options })}</span>,
};
```

## Common mistakes

- Expecting `render` to be applied: `formatValue` ignores `render`; it is the text rule, not the cell.
- Passing the column key as a string: it takes a column object. Use `table.format(row, "key")` for a key.
- Relying on `String(value)` for dates in the raw data (ISO strings): they stay text unless you set `format: "date"`;
  only real `Date` objects are formatted automatically.
