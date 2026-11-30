`csvField(value, separator?, safe?)` turns one value into one correctly quoted cell of a CSV file. CSV looks simple until a
name contains a comma, a note contains a line break or a text contains a quote; then a file built with plain
concatenation breaks the columns. It also protects against a well-known attack: a cell that starts with `=`, `+`, `-` or
`@` is run as a formula by Excel and Sheets, so user-typed text can read files or call out. `toCSV()` uses this for every
cell; you call it directly when you write CSV lines yourself.

## When to use

- Building a CSV line by hand, or exporting something that is not a table: **csvField** for each value.
- Exporting a table's rows: `toCSV()` or `table.exportCSV()`; they call this for you.
- Reading CSV: this only writes it; it does not parse.

## Parameters

- `value` - any value; `null` and `undefined` become an empty cell, everything else is converted with `String()`.
- `separator` - the column separator (default `","`; use `";"` for locales where Excel expects it). A cell containing the
  separator is quoted.
- `safe` - default `true`: a text starting with `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading `'` so a
  spreadsheet shows it as text. Plain numbers such as `-5` or `+3.2` are left alone. Pass `false` for trusted data when
  you want the raw text.

## Returns

The cell as text. It is wrapped in double quotes (with inner quotes doubled, as RFC 4180 says) when it contains a quote,
a line break, the separator, or leading or trailing whitespace; otherwise it is returned as is.

## Example

```ts
import { csvField } from "march/table";

csvField("plain");                  // plain
csvField("Smith, John");            // "Smith, John"
csvField('He said "hi"');           // "He said ""hi"""
csvField("=HYPERLINK(\"http://evil\")"); // "'=HYPERLINK(""http://evil"")"   (neutralised and quoted)
csvField(-5);                       // -5   (a number stays a number)
csvField("a;b", ";");               // "a;b"

const line = ["Ada", 36, "ada@example.com"].map((v) => csvField(v)).join(",");
```

## Common mistakes

- Joining values with `","` without quoting: any comma or line break in the data shifts the columns.
- Turning `safe` off for text from users: it opens the file to formula injection.
- Using a different `separator` in the cells than in the join: pass the same one to both.
