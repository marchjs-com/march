`FilterControl(table, col)` builds the filter input for one column: the control that fits the column's filter kind, wired
to the table's filter state. A range filter gets two number fields (Min, Max), a date range two date pickers (From, To),
a bool filter a Yes / No select, a select filter a group of checkboxes (or one select), and a text filter a search
field. It is what the Filters menu of `<Table>` is made of, and `DataGrid` uses it too.

## When to use

- A normal table: set `filter: "range"` (and so on) on columns; the toolbar's Filters menu uses this for you.
- Your own filter bar or sidebar, outside the table's toolbar: create a **FilterControl** per column and place them
  where you like.
- A filter that does not fit any of the five kinds: write your own control and call `table.setFilter(key, value)`.

## Parameters

- `table` — the `createTable()` state. The control reads `table.filters()[col.key]` and writes with
  `table.setFilter(key, value)`. An empty value removes the filter and sends the table back to page 1.
- `col` — the normalized column (`table.column(key)`). Its `filter` kind picks the control; its `label` names the
  control; `options` and `filterMultiple` shape the select kind.

## Returns

A `<fieldset class="m-table-filter m-table-filter--{kind}" data-filter="{key}">` with the column label as its
`<legend>`, so screen readers announce the group. What is inside, by kind:

- `range`: two number fields, Min and Max. Value shape `{ min, max }`; either may be empty.
- `dateRange`: two date pickers, From and To (the calendar loads when first shown). Shape `{ from, to }`.
- `bool`: a select with Yes and No and an "All" placeholder. Value `true` or `false`.
- `select`: checkboxes for the choices (`table.filterOptions(key)`: the column's `options`, or the distinct values in the
  rows). With `filterMultiple: false`, a single select. Value: an array of chosen values.
- text (anything else): a search input. Value: the text.

The controls follow the filter state, so clearing a filter elsewhere (a chip, "Clear all") resets them.

## Example

```tsx
import { createTable, FilterControl, Table } from "march/table";

const table = createTable({
  rows: products,
  columns: [
    { key: "name", filter: "text" },
    { key: "price", filter: "range" },
    { key: "category", filter: "select", options: ["tools", "toys"] },
  ],
});

// a filter sidebar of our own; the table below has its toolbar turned off
export default () => (
  <div class="shop">
    <aside>
      {table.allColumns().filter((c) => c.filter).map((c) => FilterControl(table, c))}
    </aside>
    <Table table={table} toolbar={false} />
  </div>
);
```

## Common mistakes

- Passing a column without a `filter`: it renders a text filter; set `filter` on the column first.
- Expecting a select filter to list all possible values on a server table: without `options` it lists the values of the
  rows loaded so far. Give `options` for server data.
- Creating the control and also showing the toolbar's Filters menu for the same column: both work, but two controls for
  one filter is confusing; turn the toolbar off or choose one.
