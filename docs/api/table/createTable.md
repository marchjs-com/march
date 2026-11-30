`createTable(options)` builds the state of a data table without drawing anything: the rows, the sort order, filters,
search text, current page, selection, expanded rows, the cell being edited, column layout, saved views, and the
functions that change them. It is what `<Table>` uses internally, and you can use it yourself to draw a table in your
own way, to share one table's state between several components (a toolbar here, a footer there), or to test table
behaviour without a DOM.

## When to use

- A normal table on screen: pass the same options straight to `<Table>`; it calls `createTable` for you.
- You need to read or drive the table from elsewhere (a "Clear filters" button outside it, a selected-count badge in the
  header, a custom layout): create the state with **createTable**, keep it, and give it to `<Table table={state}>`.
- Only the logic is needed, for example exporting filtered rows from a button: `state.toCSV()`.
- Sorting a plain array once: call `sortRows` instead; you do not need a whole table state.

## How it works

Every value that changes is a signal or an accessor, so anything you read from the state inside an effect or JSX
updates by itself. There are two modes, picked by one option:

- **Client mode** (`rows`): all rows are in memory. The state filters (search + column filters), sorts and pages them in
  the browser. `rows` may be an array, a signal or a function.
- **Server mode** (`source`): you provide `async (params, { signal }) => page`. The state sends the current page, size,
  sort, filters and search as `params` (renamed by `paramNames`), caches the answer under a key made of those params,
  keeps the old rows while the next page loads (`refreshing()`), cancels a request that is no longer wanted through
  `signal`, and retries `retry` times. The answer is `{ items, total?, nextCursor? }` or a plain array.

Changing a sort, filter, search or page size sends the table back to page 1. `status()` is one of `"error"`,
`"loading"` (loading and nothing to show yet), `"rows"` or `"empty"`.

### Options

- Data: `rows`, `source`, `exportAll(params)` (server mode: load every matching row for export; the default exports only
  the current page).
- Columns: `columns` (keys, column objects, or a `schema.columns()` result) or `schema`, which supplies the columns and
  validates inline edits. See `column()`.
- `rowKey` — a field name or `(row) => id`, default `"id"`. Selection, expansion and editing track rows by this id.
- Paging: `pageSize` (default 25), `paging` (`true`, `false` for one long list, or `"cursor"` for servers that give a
  `nextCursor` instead of page numbers), `paramNames`, `virtual` (`true`, or `"auto"` above `virtualThreshold`, default
  2000 rows; client mode only).
- Initial view: `sort` (`[{ key, dir }]`), `filters` (`{ key: value }`), `search`.
- Persistence: `storageKey` saves views and the column layout in localStorage; `urlKey` keeps sort, search, filters,
  page size and page in the URL query (`urlDelay` ms of debounce, default 250). `queryKey` is the cache key and the
  table's `id`.
- `onEdit(row, key, value)` saves an inline edit; if it throws, the editor stays open with the error message.
- `loading`, `error` (client mode states), `retry`, `refetchOnFocus` (server mode), `filename` (export file name).

### What you get back

Grouped as in the code: columns (`allColumns`, `visibleColumns`, `setHidden`, `moveColumn`, `setWidth`, `pin`,
`resetColumns`…), data (`rows` = the current page, `filteredRows()`, `allRows`, `total`, `loading()`, `error()`,
`refetch()`, `params`, `status`), sorting (`sort`, `setSort`, `toggleSort`), filters (`filters`, `setFilter`,
`clearFilter(s)`, `search`, `setSearch`, `activeFilters`, `filterOptions`), paging (`page`, `size`, `pageCount`, `next`,
`prev`, `setPage`, `setSize`), selection (`selected`, `toggle`, `selectPage`, `selectAllMatching`, `runBulk`…),
expansion, inline edit (`startEdit`, `setDraft`, `commitEdit`, `cancelEdit`), views (`saveView`, `applyView`,
`snapshot`) and export (`toCSV`, `toJSON`, `exportCSV`, `exportJSON`).

## Example

```tsx
import { createTable, Table } from "march/table";
import { Button } from "march/ui";

type Person = { id: number; name: string; age: number; city: string };

const people = createTable<Person>({
  source: async ({ page, size, sort, search }, { signal }) => {
    // the table passes AbortSignal so a superseded request is cancelled
    const res = await fetch(`/api/people?page=${page}&size=${size}&q=${search}&sort=${sort.map((s) => s.key).join()}`, { signal });
    return res.json(); // { items: Person[], total: number }
  },
  columns: ["name", { key: "age", filter: "range" }, { key: "city", filter: "select" }],
  sort: [{ key: "name", dir: "asc" }],
  urlKey: "people",
});

export default () => (
  <section>
    <Button on:click={() => people.clearFilters()}>Clear filters</Button>
    <p>{people.total() ?? "?"} people, page {people.page()}</p>
    <Table table={people} label="People" />
  </section>
);
```

## Common mistakes

- Passing both `rows` and `source`: `source` wins and `rows` is ignored.
- Server mode without `total`: the table cannot know the number of pages; page buttons become Previous / Next only.
- Creating the state inside something that runs again and again (a reactive function, a `<For>` item): it owns signals
  and effects, so create it once, in the component body (which runs once in March) or at module level.
- Reading `rows()` expecting all rows: it is the current page. Use `filteredRows()` for every row that passes the
  filters, `allRows()` for the unfiltered data.
- Expecting `rowKey` to be unique by magic: duplicate ids make selection and keyed rendering mix rows up.
