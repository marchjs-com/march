# ExportDialog

The "Export" window of a table or a list. The person picks:

- the **format**: CSV, Excel `.xlsx`, TSV or JSON (`formats` chooses which and in which order);
- the **rows**: all of them, the filtered ones (`filtered`), or the selected ones (`selected`); a choice shows only
  when you pass its rows;
- the **columns** and their order: tick boxes, reordered by drag or with the keyboard (Space lifts a column, the
  arrows move it, Space drops it: `march/behaviors/sortable`), Select all / Select none;
- the **file name**, the **header row**, and for CSV the **separator** (`,` or `;`, which spreadsheets in comma-decimal
  locales expect) and the **decimal mark**.

A preview shows the first rows of the file as it will be written. CSV cells are formula-safe (`csvField`), CSV and TSV
start with a BOM so spreadsheets read UTF-8, and the file is saved with march/table's `download`. The Excel writer is
its own module, loaded only when `.xlsx` is chosen (an uncompressed zip, no library; numbers stay numbers).

```tsx
import { ExportDialog } from "march/workspace";

let $open = false
<Button on:click={() => $open = true}>Dışa aktar</Button>
<ExportDialog open={$open} onClose={() => $open = false} rows={orders} filtered={$shown} selected={$picked}
  schema={Order} defaults={{ filename: "siparisler", delimiter: ";", decimal: "," }} />
```

Helpers: `exportText(rows, columns, settings)` (CSV / TSV / JSON text), `exportFile(rows, columns, settings)` (the file,
Excel too), `exportCell(value, decimal)`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `open`, `onClose` | `boolean` / accessor, `() => void` | | shown while true; called by Cancel, Escape, × and after an export |
| `rows` | `R[]` | | every row |
| `filtered`, `selected` | `R[]` | | add the "Filtered" and "Selected" choices |
| `columns` | `{ key, label, value(row), on }[]` | schema / first row | the columns; `on: false` starts unticked |
| `schema` | `Schema` | | columns (labels) from a schema |
| `formats` | `("csv" \| "xlsx" \| "tsv" \| "json")[]` | all four | formats offered, in order |
| `defaults` | `Partial<ExportSettings>` | | starting format, scope, filename, header, delimiter, decimal, columns |
| `preview` | `number` · `false` | `5` | rows in the preview |
| `download` | `boolean` | `true` | save the file; `false`: only `onExport` |
| `onExport` | `(file) => unknown` | | `{ name, type, data, rows, settings }`; a promise keeps the button busy, a throw keeps the dialog open |
| `labels` | `ExportDialogLabels` | translated | every text |
| `size` | `sm` · `md` · `lg` · `full` | `md` | |
| `motion` | `scale` · `fade` · `rise` · `none` · `false` | `scale` | the window's entrance; `false` also stops the column glide |
| `class` | | | |

## Accessibility

It is a modal Dialog (focus trapped, Escape closes, focus returns to the opener) titled "Export". Every choice is a
labelled control (ChoicePicker, TextInput, Toggle, Checkbox). The column list is named "Columns"; each column row is
focusable, named by its column and described "Press Space to reorder, then the arrow keys."; a keyboard move is
announced with the new position. The row and column count under the dialog is a polite live region. With reduced
motion the window and the columns move without animation.

## Composed of

Dialog, ChoicePicker, Checkbox, TextInput, Toggle, Button, CodeView (preview); march/behaviors/sortable (column order);
march/table's `csvField`, `rawValue` and `download`.
