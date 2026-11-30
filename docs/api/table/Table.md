`Table` shows records as an accessible data table: a header you can click to sort, a toolbar with search, filters, column
settings and export, paging, and optionally row selection with bulk actions, row actions, expandable details and inline
editing. On a narrow screen it turns into a list of cards. It runs the same logic as `createTable()`, so everything you
can set there you can set here, and it needs no state code of your own for the common cases.

## When to use

- Records with several fields the person must compare, sort or filter: **Table**.
- A spreadsheet-like grid with cell-by-cell navigation and editing: `DataGrid`.
- A short list where each item is a card or a sentence: render a `<For>` list; you do not need columns.
- You want the table's state outside it (a "Clear filters" button elsewhere): `createTable()` and pass it as `table`.
- Data that must be edited as a form, one record at a time: `Form` with the same `schema`.

## How it works

`Table` runs once and builds the DOM; later changes update only the parts affected. It accepts every `createTable()`
option (or a ready `table`) plus the rendering props below. Data comes from `rows` (client mode: filtering, sorting and
paging happen in the browser) or `source` (server mode: your async function receives page, size, sort, filters and
search, and returns the page). The columns come from `columns` or from a `schema`.

- Header cells with a sortable column are buttons: click sorts ascending, then descending, then off; Shift-click adds
  the column to a multi-column sort (small numbers show the order). `aria-sort` is kept in step.
- The toolbar (turn it off with `toolbar={false}`) has a search box (`search={false}` hides it), a Filters menu when any
  column has a `filter`, a Columns menu (show, hide, move, pin, reset), a Views menu when you set `storageKey`, and an
  Export menu (CSV, JSON; `exportable={false}` removes it). The menus load their popover code the first time you open
  one. Active filters appear as removable chips with "Clear all".
- The footer shows the range ("1–25 of 120"), a page size menu (`pageSizes`, default 10, 25, 50, 100) and Previous /
  Next buttons; with cursor paging or an unknown total only the two buttons show. After a page change the table keeps the
  button you pressed under the pointer. With virtual scrolling there is no pager.
- Loading shows skeleton rows (`skeletonRows`), an error shows an error box with Retry in server mode, and no rows
  shows "No data yet." or your `empty` content; if filters caused it, "No matching rows." with a Clear filters button.
- Columns can be resized by dragging the edge and reordered by dragging the header (`resizable={false}` /
  `reorderable={false}` to turn off); the layout is kept in `storageKey`.
- `layout` is `"auto"` (cards below `cardBreakpoint`, default 640 px), `"table"` or `"cards"`. Virtual scrolling only
  exists as a table.

## Props

Every `createTable()` option (see there), plus:

- `table` — a ready state; the data options are then ignored.
- `selectable` — a checkbox column, select-all for the page, Shift-click for a range, and a bar with the count. When the whole page is
  selected and more rows match, it offers "Select all N matching".
- `bulkActions` — actions on the selected rows, shown in the bar; each is `{ label, run(rows), visible?, disabled?,
  busy?, opts? }` or an `action()` object. The selection clears when a run succeeds.
- `rowActions` — actions on one row (`run(row)`), in the last column: inline buttons for up to two, a ⋮ menu for more
  (`rowActionsInline` forces either).
- `onRowClick(row, event)` — a click on the row (not on a button, input or link) or Enter on it.
- `expand(row)` — content shown under a row; adds a toggle. With no `onRowClick`, a row click toggles it.
- `empty`, `caption` (a hidden table caption), `label` (accessible name), `class`, `rowClass(row)`.
- `height` (480), `rowHeight` (40), `overscan` (6) — virtual scrolling; rows must have a fixed height.
- `toolbarEnd` — your own content at the end of the toolbar; `searchDelay` — ms after typing before searching (300
  server, 120 client).

A column's `editable: true` turns a cell into an editor on double-click, Enter or F2.

## Accessibility and keyboard

When the table is interactive (selectable, row actions, expand, `onRowClick` or editable columns) it is a `role="grid"`
with `aria-rowcount`, `aria-colcount`, `aria-multiselectable` and `aria-selected`; otherwise it is a plain table. One
cell at a time is in the Tab order; arrows move between cells, Home / End jump to the row's ends, Ctrl+Home / Ctrl+End
to the first or last row, Page Up / Page Down move 10 rows. Space toggles selection, Enter or F2 edits an editable
cell, Enter on another cell activates the row. In the editor Enter saves and Escape cancels. Text inputs keep their
own keys. Counts and the range are announced through a live region, and every icon button has a label.

## Example

```tsx
import { Table } from "march/table";

type Order = { id: number; customer: string; total: number; status: "open" | "paid" | "late"; placed: string };

let $orders: Order[] = [];
let $busy = true;

fetch("/api/orders").then((r) => r.json()).then((rows) => { $orders = rows; $busy = false; });

const refund = { label: "Refund", run: (o: Order) => api.refund(o.id), opts: { danger: true } };
const markPaid = { label: "Mark as paid", run: (rows: Order[]) => api.markPaid(rows.map((r) => r.id)) };

export default () => (
  <Table
    label="Orders"
    rows={$orders}
    loading={$busy}
    selectable
    bulkActions={[markPaid]}
    rowActions={[refund]}
    storageKey="orders"
    columns={[
      { key: "customer", filter: "text" },
      { key: "total", format: ["money", "USD"], filter: "range" },
      { key: "status", filter: "select", options: ["open", "paid", "late"] },
      { key: "placed", type: "date", filter: "dateRange" },
    ]}
    sort={[{ key: "placed", dir: "desc" }]}
    expand={(o) => <p>Order #{o.id} for {o.customer}</p>}
  />
);
```

## Common mistakes

- Using a signal's value instead of the signal: pass `rows={$orders}` so the table follows changes; a copied array
  never updates.
- Forgetting `rowKey` when the id field is not `"id"`: a row without that field is identified by the row object
  itself, so selection and expansion break as soon as the data is reloaded.
- Changing `rows` with a new array of new objects on every poll: selection and expanded rows are tracked by row id, so a
  stable id keeps them; a missing id loses them.
- Importing the component but not the styles: add `import "march/css/table.css"`.
- Expecting `onRowClick` when you click a button inside a cell: clicks on buttons, inputs, links and labels are ignored on purpose.
