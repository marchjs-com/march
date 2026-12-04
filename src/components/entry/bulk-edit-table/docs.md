# BulkEditTable

A spreadsheet-like editor for many records of one schema at once. It is **DataGrid** (virtual rows and columns, the
keyboard cursor, the cell editors, the column menu) driven by **the schema** (columns, how pasted text is read, which
values are errors) — not a second grid and not a second validator.

```tsx
import { BulkEditTable } from "march/components/entry/bulk-edit-table";
import { schema } from "march/schema";

const Product = schema({
  name: { type: "text", required: true, max: 60 },
  price: { type: "money", currency: "TRY", min: 0 },
  stock: "int",
  status: { type: "pick", options: [{ value: "draft", label: "Taslak" }, { value: "live", label: "Yayında" }] },
  launch: "date",
  featured: "bool",
});

<BulkEditTable schema={Product} rows={$products}
  onSave={(rows, { added, updated, removed }) => api.products.saveMany({ added, updated, removed })} />
```

## What it does

- **Paste from Excel / Google Sheets** (Ctrl+V on the grid): the block lands at the cursor and spreads over rows and
  columns; a paste longer than the table adds rows (`grow`). One copied cell fills the whole selected range. Each cell
  is read by its field: `1.234,56`, `1,234.56`, `12,5`, `₺1.250`, `(12)`, `12%` (percent fields) → numbers;
  `25.11.2026`, `11/25/2026`, `2026-11-25` and spreadsheet day numbers → dates; yes / no, evet / hayır, 1 / 0, x, ✓ →
  booleans; pick options by value **or label** (case and accents ignored), multi values split on `,` `;` `|`. Text that
  does not read as its type stays as typed and is marked as an error. CSV is read too (when the text has no tab and its
  lines share a `,` or `;` count; force it with `paste="csv"`).
- **Ranges**: Shift+arrows, Shift+click and dragging over cells select a block; Ctrl+A selects all; Escape collapses.
- **Keys**: arrows move, Tab / Shift+Tab move along the row and wrap (and leave the grid at its first / last cell),
  Enter / F2 / typing edits (Enter saves and moves down), Delete clears the range, Ctrl+C copies it as TSV, Ctrl+X
  cuts, Ctrl+V pastes, Ctrl+D fills down, Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) undo / redo, Ctrl+Enter inserts a row below,
  Ctrl+Shift+D duplicates the range's rows, Ctrl+Delete deletes them.
- **Fill handle**: the square in the range's corner; drag it down, up or sideways. Numbers and dates in an even series
  continue (1, 2 → 3, 4…; one week apart → the next weeks), anything else repeats.
- **Validation** from the schema per cell and per row (the schema's own `validate(values)` gives row errors): a red
  corner flag and the message as the tooltip and for screen readers; the toolbar says "3 rows have errors" with
  **Next error**. Save refuses while errors remain and jumps to the first one. New rows nobody typed in are not
  validated and not saved.
- **Changes**: changed cells carry a dot, new rows a green bar. `onChange(rows)` after every change,
  `onSave(rows, { added, updated: [{ row, before, keys }], removed })` on Save; after it resolves the current values
  are the new saved state (throw to keep the changes).
- **Undo / redo**: every paste, fill, clear, edit and row change is one step; the cursor and the range come back with
  it. Pass the app's `undoStack()` (`march/managers/undo`) as `undo` to share one history.
- **Large data**: DataGrid renders only the cells in view; validation and change marks are cached per row object.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `schema` | `Schema` | — | columns, types, validation |
| `rows` | array / signal / getter | `[]` | the records; a new value reloads (and clears the own history) |
| `columns` | `(string \| { key, …DataGridColumn })[]` | every schema column | order, width, pin, aggregate, `editable: false` |
| `newRow` | `() => Partial<V>` | schema defaults | values of a new row |
| `maxRows` | number | — | add, duplicate and paste stop there |
| `onChange` | `(rows) => void` | — | after every change |
| `onSave` | `(rows, changes) => unknown` | — | the Save button (hidden without it) |
| `tools` | boolean / `{ add, duplicate, remove, fill, undo, errors, count, save }` | `true` | toolbar; an object turns single tools off |
| `fillHandle` | boolean | `true` | |
| `paste` | `true \| "tsv" \| "csv" \| false` | `true` | |
| `grow` | boolean | `true` | a long paste adds rows |
| `dirtyMarks` | boolean | `true` | changed-cell dots and new-row bars |
| `decimal` | `"," \| "."` | the locale's | decimal mark for numbers that read both ways (`1.234`) |
| `dateOrder` | `"dmy" \| "mdy"` | the locale's | for dates like `03/04/2026` |
| `undo` | `UndoStack` | its own `undoHistory()` | |
| `height` / `rowHeight` | px | `420` / `36` | |
| `columnMenu` | boolean | `true` | DataGrid's ⋮ header menu |
| `motion` | boolean / `{ added, removed, error, jump }` | `true` | each `{ frames, duration, easing }` or `false` |
| `labels` | `Partial<BulkEditLabels>` | translated | every text it writes |
| `label` | string | "Bulk edit table" | accessible name |
| `api` | `(api) => void` | — | `rows()`, `changes()`, `errorCount()`, `save()`, `paste(text, at?)` (`at.r` = the row count appends), `copy()`, `select(r1, c1, r2, c2)`, `addRow()`, `duplicate()`, `remove()`, `fillDown()`, `clear()`, `undo()`, `redo()`, `nextError()`, `grid()` |
| `class` | class | — | |

The text ↔ value helpers are exported for your own importers: `parseTable(text)`, `toTSV(rows)`,
`coerceCell(field, text)`, `parseCellNumber`, `parseCellDate`, `parseCellBool`, `series(seed, count)`.

## Motion

Rows that come in (add, duplicate, paste, undo of a delete) slide in; deleted rows slide out before they leave
(mirrored in RTL); a cell that just turned invalid shakes; "Next error" pulses its cell; the error summary pops when
errors appear. All run on the motion engine (`play`), honour reduced motion, global speed and pause, and each is
replaced or turned off with `motion`: `motion={{ removed: false, error: { duration: 500 } }}`, `motion={false}`.

## Accessibility

DataGrid's grid semantics (`role="grid"`, row / column counts and indexes, `aria-activedescendant` on the cursor). A
cell's error and the "changed" mark are in its accessible text; paste, fill, copy, delete, undo and save results are
announced through a live status. Toolbar buttons carry their shortcut in the title.

## Composed of

DataGrid (the grid), Button and IconButton (toolbar), LiveStatus (announcements); the schema (`march/schema`), the undo
engine (`undoHistory`, march/managers/undo), the clipboard manager and the drag behavior (range and fill handle).
