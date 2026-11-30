`toCSV(rows, columns, options?)` converts rows into the text of a CSV file, using a table's column definitions to decide
which fields go in, in which order and under which header. The result is a string you can download, copy or send to a
server. Values are quoted by RFC 4180 rules and made safe against spreadsheet formula injection (see `csvField`). A table
offers the same through `table.toCSV()` and `table.exportCSV()`; use this function when you have rows and columns but not
a running table.

## When to use

- Exporting rows you hold yourself (a report, an API result) with column definitions: **toCSV**.
- Exporting what a `<Table>` shows: the toolbar's Export menu, or `table.exportCSV()` (it also downloads the file).
- JSON instead of CSV: `toJSON()`.
- One cell only: `csvField()`.

## Parameters

- `rows` - the rows to export.
- `columns` - column definitions. A column is included unless it has `export: false`, and it needs a `key` or an
  `exportValue`. The header is the column's `label`, or its `key`.
- `options`:
  - `header` - write the header line (default `true`).
  - `separator` - column separator (default `","`).
  - `eol` - line break (default `"\r\n"`). No line break is added after the last line.
  - `bom` - start the file with a byte order mark, so Excel reads UTF-8 correctly (default `false`; `table.exportCSV()` turns it on).
  - `safe` - protect text beginning with `=`, `+`, `-`, `@` from being run as a formula (default `true`).
  - `formatted` - use `format(row, col)` for each cell instead of the raw value (default `false`).
  - `format` - the formatter used when `formatted` is true. The default is the same raw conversion, so pass the table's
    `formatValue` to get labels, "Yes" / "No" and formatted dates.

A column's `exportValue(row)` always wins over both modes.

## Returns

The CSV text: the header line, then one line per row. Raw values are converted simply: `null` becomes empty, a `Date`
becomes an ISO string, an array is joined with `"; "`, an object becomes JSON.

## Example

```ts
import { toCSV, formatValue } from "march/table";

const people = [
  { name: "Ada", city: "London", joined: new Date("2020-03-01"), tags: ["admin", "dev"] },
  { name: "Smith, John", city: "Paris", joined: null, tags: [] },
];
const columns = [
  { key: "name", label: "Name" },
  { key: "joined", label: "Joined" },
  { key: "tags", label: "Tags" },
  { key: "id", label: "Internal id", export: false },     // left out
];

toCSV(people, columns);
// Name,Joined,Tags\r\nAda,2020-03-01T00:00:00.000Z,admin; dev\r\n"Smith, John",,

toCSV(people, columns, { separator: ";", bom: true, formatted: true, format: formatValue });
```

## Common mistakes

- Expecting `formatted: true` to format on its own: without `format` it is the raw conversion. Pass `formatValue`.
- Opening the file in Excel without `bom`: accented letters may look broken.
- Using `eol: "\n"` and then reading in tools that expect `\r\n`: keep the default unless you know otherwise.
