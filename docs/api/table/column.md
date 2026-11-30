`column(input)` turns whatever you wrote for one table column into the full, normalized column the table works with.
You can describe a column as just a key (`"name"`), as an object (`{ key: "price", format: ["money", "USD"] }`) or as an
entry of `schema.columns()`; the table needs every one of them to have a label, an alignment, a sort flag and so on.
`column()` fills those in. `createTable()` calls it for every column, so in app code you rarely call it yourself; it is
useful in tests, in custom renderers, and when you build columns programmatically and want to see the result.

## When to use

- Declaring columns for a table: just write keys or objects in `columns`; no need to call `column()`.
- Reading what a column will look like after the defaults (its label, align, sortable): **column**.
- Looking up a column of a running table: `table.column(key)` (already normalized).

## Parameters

`input` is a key string, a `Column` object or a schema column. For an object, the fields you may set:

- Identity and content: `key` (a field of the row; any string for computed columns), `label`, `value(row)` (raw value
  instead of `row[key]`), `format` (a function `(value, row) => text`, a pipe name such as `"date"`, or `[pipe, ...args]`
  such as `["money", "EUR"]`), `render(row)` (custom cell content; wins over `format`), `headerRender()`.
- Sorting and search: `sortable`, `sortValue(row)`, `searchable`, `searchValue(row)`.
- Filtering: `filter` (`"text"`, `"range"`, `"dateRange"`, `"select"`, `"bool"`; `true` means `"text"`), `options` (the
  choices of a select filter and the labels shown for values), `filterMultiple` (select filter: checkboxes, or `false`
  for a single choice), `filterValue(row)`, `filterFn(row, value)` (your own predicate).
- Layout: `align` (`"start"`, `"center"`, `"end"`), `width`, `minWidth`, `maxWidth`, `pin` (`"left"` / `"right"`),
  `hidden`, `resizable`, `cellClass`, `headerClass`.
- Editing and export: `editable`, `type` (the input used by the inline editor: `"number"`, `"int"`, `"date"`, `"bool"`,
  `"email"`…), `validate(value, row)`, `export` (`false` leaves it out of CSV and JSON), `exportValue(row)`.

## Returns

A normalized `TableColumn` with your fields kept and these filled in when you did not set them:

- `label` — the key in title case (`unitPrice` becomes "Unit price").
- `sortable` — true when there is a `key` or a `sortValue`.
- `searchable` — true when there is a `key` and the filter is not `"range"` or `"dateRange"`.
- `minWidth` — 48.
- `filter` — `true` becomes `"text"`; nothing becomes `null`.
- `align` — `"end"` for number-like types (`number`, `int`, `money`, `percent`, `date`, `datetime`, `time`, `bytes`,
  `duration`…), for numeric `format` pipes and for `range` / `dateRange` filters; otherwise `"start"`. Numbers line up
  on their last digit this way.

## Example

```ts
import { column } from "march/table";

column("unitPrice");
// { key: "unitPrice", label: "Unit price", sortable: true, searchable: true, minWidth: 48, align: "start", filter: null }

column({ key: "price", format: ["money", "USD"], filter: "range" });
// align "end" (range filter), searchable false (a range filter is not a text match)

// a computed column: the key is only a name, `value` reads the cell, `sortValue` decides the order
column({ key: "fullName", label: "Name", value: (p) => `${p.first} ${p.last}`, sortValue: (p) => p.last });
```

## Common mistakes

- Setting `format` and `render` and expecting both to run: `render` wins for the cell and the card; `format` is
  what CSV and JSON export use when you ask for formatted values.
- A `select` filter without `options` on data that has many distinct values: the choices are collected from the loaded
  rows (up to 200); give `options` for a complete, labelled list.
- Dotted keys (`"user.name"`): the key is read as one property name. Use `value: (row) => row.user.name`.
