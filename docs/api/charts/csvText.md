`csvText` returns the data behind a chart as CSV text. Every March chart ships a visually hidden data table for screen
readers; `csvText` reads that table, so the export contains exactly what assistive technology users get, with the chart's
own labels and number formatting.

## When to use

- "Download data" for a chart: `csvText` (or **exportChart** with `"csv"`, which also saves the file).
- The chart as an image: **svgText** / **pngBlob**.
- Exporting your own application data as CSV rather than a chart's: use the table helpers (`toCSV`) on your rows.

## How it works

It looks for the first `<table>` inside `root`; if there is none it returns `""`. For every `<tr>` it takes each child cell
(`th` or `td`), reads its text, and escapes it with the same rules as table export: fields with a comma, quote or line
break are wrapped in quotes with inner quotes doubled; a text that starts with `=`, `+`, `-`, `@`, tab or carriage return
(spreadsheet formulas) gets a leading apostrophe so a spreadsheet does not execute it, except plain numbers. Rows are
joined with `\r\n` and the text starts with a byte order mark, so Excel reads UTF-8 correctly.

## Parameters

- `root` — the chart wrapper that contains the data table.

## Returns

CSV text, or `""` if no table was found.

## Example

```ts
import { csvText } from "march/charts";

const chart = document.querySelector<HTMLElement>("#signups")!;
const csv = csvText(chart);
if (csv) {
  console.log(csv.slice(1).split("\r\n")[0]); // header row (slice(1) drops the byte order mark)
}
```

## Common mistakes

- Passing the `<svg>` element: the table is a sibling of the svg; pass the wrapper that contains both.
- Treating the apostrophe as a bug: it is on purpose, it protects against formula injection.
- Using it on a chart whose data table is not rendered (a custom chart without one): you get `""`.
