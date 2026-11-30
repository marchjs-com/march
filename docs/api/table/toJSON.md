`toJSON(rows, columns, options?)` converts rows into a JSON string: an array with one object per row, keyed by the column
keys. Like `toCSV`, it uses the table's column definitions to decide which fields are exported, so hidden export columns
and computed columns behave the same in both formats. Use it to hand a table's data to another tool or an API, or to
offer a "download as JSON" button.

## When to use

- Rows plus column definitions to JSON text: **toJSON**.
- What a `<Table>` shows: `table.toJSON()` or `table.exportJSON()` (which also downloads the file).
- A flat text file for spreadsheets: `toCSV()`.
- Serialising the rows exactly as they are, with every field: plain `JSON.stringify(rows)`; this function keeps only the
  exported columns.

## Parameters

- `rows` - the rows to export.
- `columns` - column definitions. A column is included unless it has `export: false`, and it needs a `key` or an
  `exportValue`. The property name in each object is `key`; a computed column with an `exportValue` and no `key` is keyed
  by its `label`, as in the CSV header.
- `options`:
  - `space` - indentation passed to `JSON.stringify` (default `2`; use `0` for a compact one-liner).
  - `formatted` - use `format(row, col)` for the values instead of the raw ones (default `false`).
  - `format` - the formatter for `formatted` (default: `formatValue`, the display text the table shows).

A column's `exportValue(row)` always wins. A value of `undefined` is written as `null`.

## Returns

A JSON string. Unlike CSV, raw values keep their type: numbers stay numbers, booleans stay booleans, nested arrays and
objects stay structures, and a `Date` is written by `JSON.stringify` as an ISO string.

## Example

```ts
import { toJSON } from "march/table";

const orders = [{ id: 1, customer: "Ada", total: 12.5, paid: true, note: undefined }];
const columns = [{ key: "id" }, { key: "customer" }, { key: "total" }, { key: "paid" }, { key: "note" }];

toJSON(orders, columns, { space: 0 });
// [{"id":1,"customer":"Ada","total":12.5,"paid":true,"note":null}]

toJSON(orders, columns, { space: 0, formatted: true });
// "paid" becomes "Yes" (display text), numbers become strings
```

## Common mistakes

- Giving two computed columns (`exportValue`, no `key`) the same `label`, or no label: they share one property name and
  overwrite each other. Give each a distinct `label` or a `key`.
- Expecting JSON to include columns you hid in the UI: it uses the columns you pass; hide with `export: false`.
- Expecting raw values from `formatted: true`: it gives display text ("Yes", labels, formatted dates), numbers as strings.
