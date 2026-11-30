`DataGrid` is a spreadsheet-like table for big data. It draws only the rows and columns that are in view, so 100 000 rows
with many columns still scroll smoothly. On top of that it gives you what people expect from a data tool: click a
header to sort, search and filters in a toolbar, grouping with totals, a totals footer, pinned columns, columns you can
drag to reorder and resize, inline cell editing, row selection, CSV export and a keyboard cursor that moves from cell to
cell. It is built on the table engine (`createTable` from `march/table`), so every column option of that engine works here.

## When to use

- A large or wide table that people explore, sort, group or edit like a spreadsheet: **DataGrid**.
- A normal table of a few dozen rows that mostly displays data: the **Table** component from `march/table`, which is
  lighter and flows with the page.
- A hierarchy rather than rows and columns: **TreeView**.
- Server-side data, saved views or URL-synced filters: create the state yourself with `createTable()` and give it as
  `table`.

## How it works

`DataGrid` runs once and builds a scroll area of fixed `height`. A virtual window keeps only the visible cells in the
DOM and recycles them as you scroll, in both directions, so cost depends on what is visible, not on the data size.

- **Data and columns.** `rows` is an array, a signal or a getter; when it changes the grid updates. `columns` is a list
  of column keys (`"name"`) or column objects. `columns` may be a getter or a signal too; column definitions and aggregates stay live. Besides every column
  option of the table engine (`label`, `width`, `format`, `render`, `align`, `pin`, `filter`, `editable`, `validate`,
  `hidden`, `sortable`…), a column can have `aggregate` and `groupable`.
- **Identity.** `rowKey` (default `"id"`) tells the grid which field or function identifies a row, so selection and edits
  follow the row when data changes.
- **Sorting, search, filters.** A click on a header sorts, Shift+click adds another sort level. The toolbar has a search
  box, filter controls and a CSV button; `toolbar={{ csv: false }}` turns single tools off and `toolbar={false}` removes
  the bar. Each header has a ⋮ menu (turn it off with `columnMenu={false}`) to sort, group, pin and hide.
- **Grouping and totals.** `groupBy` is a list of column keys; rows are grouped in that order and group rows show
  aggregates. An `aggregate` is `"sum"`, `"avg"`, `"min"`, `"max"`, `"count"`, `"distinct"` or a function
  `(values, rows) => result`. If any column has an aggregate, a footer shows totals over all filtered rows (`footer`
  forces it on or off). Pass `onGroupBy` to own the grouping: then `groupBy` is controlled and the grid calls
  `onGroupBy(keys)` when the user changes it from a menu or the toolbar.
- **Editing.** A column with `editable: true` opens an editor on double-click, Enter, F2 or typing. Enter saves and moves
  down, Tab saves and moves on, Escape cancels. The grid calls `onEdit(row, key, value)`; return a promise to wait for a
  save, and throw to show the error message in the cell. A saved cell flashes.
- **Selection.** `selectable` adds checkboxes and the keys Space, Shift+↑↓, Ctrl+click and Ctrl+A.
- **Texts.** Every text the grid writes is in `labels` (search placeholder, menu items, empty states, "Total", names of
  aggregates, and functions such as `rows(n)` and `selected(n)`), so you can translate or reword them. `empty` is `true`
  (the built-in empty state), `false` or your own node.

## Props

- `rows`, `columns`, `rowKey`, `table` — the data. `table` is an existing `createTable()` state; with it `rows` is ignored.
- `height` (px, default 480) — fixed height of the scroll area. `rowHeight` (px or accessor, default 36) — density.
- `groupBy`, `onGroupBy`, `footer` — grouping and totals.
- `selectable`, `onEdit`, `onActivate` — selection and editing. `onActivate(row, key)` runs on Enter or double-click of a
  cell that is not editable.
- `toolbar`, `columnMenu`, `empty`, `labels`, `animate` (default `true`: row entrance, column slide, save flash),
  `filename` (CSV name, default "data"), `label` (accessible name, default "Data grid"), `class`.

## Example

```tsx
import { DataGrid } from "march/components/data/data-grid";

type Order = { id: number; customer: string; region: string; amount: number };

function Orders(props: { orders: Order[]; save: (id: number, key: string, value: unknown) => Promise<void> }) {
  let $grouping: string[] = ["region"];
  return <DataGrid rows={props.orders} rowKey="id" selectable height={520}
    groupBy={$grouping} onGroupBy={(keys) => { $grouping = keys; }}
    columns={[
      // pinned and editable: the name stays in view while the other columns scroll
      { key: "customer", label: "Customer", pin: "left", editable: true },
      { key: "region", label: "Region", filter: "select" },
      // group rows and the footer show the sum of this column
      { key: "amount", label: "Amount", format: ["money", "USD"], aggregate: "sum" },
    ]}
    // throwing inside onEdit would show the message in the cell
    onEdit={(row, key, value) => props.save(row.id, key, value)}
    labels={{ rows: (n) => `${n} orders` }} />;
}
```

## Accessibility and keyboard

The grid is `role="grid"` with `aria-rowcount` and `aria-colcount` for the full size (not only the drawn window),
`aria-rowindex` and `aria-colindex` on rows and cells, `aria-sort` on headers, `aria-selected` on selected rows and
`aria-expanded` and `aria-level` on group rows. The whole grid is one tab stop, and the cursor cell is announced through
`aria-activedescendant`. Arrow keys move the cursor; Enter, F2 or typing edits; group rows open and close with Enter or
← →; Ctrl+C copies the selected rows (tab separated, with a header) or the cursor cell. Resize handles are separators
with their width, and ← → on a focused handle resize a column. Motion follows the motion engine, so reduced motion applies.

## Common mistakes

- Expecting the grid to fill its parent: it is a fixed 480 px tall unless you set `height` (a number of px).
- Rows without a unique `id` field and no `rowKey`: selection and edits attach to the wrong row. Set `rowKey`.
- Passing a plain `columns` array and mutating it: the grid sees a new array, a getter or a signal, not an edit in place.
  Give `columns={() => list}` (or a signal) and replace the list.
- Updating `rows` by mutating the array: replace it (`$rows = [...$rows, row]`) so the signal notices.
- Doing slow work in `onEdit` and ignoring failures: return the promise and throw on error, so the cell shows the message.
