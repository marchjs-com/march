`CellEditor(table, col, row, idBase, onKey?)` builds the small inline editor that appears in a table cell while a person
edits it: the right input for the column's type, a validation message under it, Enter to save and Escape to cancel. It is
a building block: `<Table>` and `DataGrid` call it for you when a column has `editable: true`. You use it only if you draw
table cells yourself and want the same editing behaviour.

## When to use

- A normal editable table: set `editable: true` on the column and `onEdit` on the table; do not call this.
- Your own grid or cell renderer on top of `createTable()` state, and you want the editor the table uses: **CellEditor**.
- A standalone form field: use the form inputs (`TextInput`, `NumberInput`, `Select`…) or a `Form` with a schema.

## Parameters

- `table` — the `createTable()` state. The editor reads `table.editing()` (the draft value, the error, `saving`) and calls
  `table.setDraft`, `table.commitEdit` and `table.cancelEdit`. Start an edit first with `table.startEdit(row, key)`.
- `col` — the normalized column being edited. Its type decides the control: a column with `options` gets a `Select`;
  `type: "bool"` a `Checkbox`; `number`, `int`, `money` and `percent` a `NumberInput` (whole numbers for `int`); `date` a
  `DatePicker` (loaded on first use); everything else a `TextInput`, with the matching input type for `email`, `url`,
  `color` and `time`.
- `row` — the row being edited (used to make the control's id).
- `idBase` — a prefix for the control's id, usually the table's id, so ids stay unique.
- `onKey` — optional `(event) => void` that sees each key first. Call `event.preventDefault()` in it to take over a key
  (`DataGrid` uses it so Tab saves and moves on).

## Returns

A `div.m-table-edit` element. It focuses its input one tick after it is attached, shows `table.editing().error` under the
control through the form field, and disables the control while `saving` is true. Key presses inside it do not bubble to
the grid, so arrow keys move the text cursor, not the cell focus.

## How saving works

Enter calls `table.commitEdit()`. It validates the draft (the schema's `validateField` if the table has a `schema`,
then the column's `validate`), converts it (a schema parses it; without a schema, the text of a column with `type: "number"`
becomes a number), then calls `onEdit(row, key, value)`. If validation fails or `onEdit` throws, the editor stays open with the
message. On success the editor closes. Escape calls `table.cancelEdit()`.

## Example

```tsx
import { createTable, CellEditor } from "march/table";

type Item = { id: number; name: string; qty: number };
const table = createTable<Item>({
  rows: [{ id: 1, name: "Pen", qty: 10 }],
  columns: [{ key: "name", editable: true }, { key: "qty", type: "int", editable: true }],
  onEdit: async (row, key, value) => { await api.patch(row.id, { [key]: value }); },
});

// a hand-made cell: show the text, or the editor while this cell is being edited
const cell = (row: Item, key: "name" | "qty") => {
  const col = table.column(key)!;
  return () => {
    const e = table.editing();
    return e && e.id === table.idOf(row) && e.key === key
      ? CellEditor(table, col, row, table.id)
      : <span on:dblclick={() => table.startEdit(row, key)}>{table.format(row, col)}</span>;
  };
};
```

## Common mistakes

- Calling `CellEditor` without `table.startEdit()`: there is no draft, and the editor shows an empty control.
- Creating it for every cell all the time: render it only for the one cell whose `table.editing()` matches.
- Expecting changes to be saved on blur: only Enter (or your own `table.commitEdit()`) saves.
