`sortRows(rows, sort, columns, locale?)` returns the rows in the order a sort list asks for: by one column or by several
(sort by status, then by date). It is the sort the table applies in the browser, with the behaviour people expect from a
data table: numbers compare as numbers, dates as moments in time, text with the language's own alphabet and with
"item 2" before "item 10", and empty values always at the end. It does not change the array you give it.

## When to use

- Sorting an array by a table's column rules: **sortRows**.
- Sorting inside a table: set `sort` on `createTable` / `<Table>` and let the header buttons change it.
- A plain one-off sort of numbers: `Array.prototype.toSorted` is enough.
- A server-side sort: the table sends the sort list to your `source`; you do not call this.

## Parameters

- `rows` - the rows.
- `sort` - the sort list: `[{ key, dir }]` with `dir` `"asc"` or `"desc"`. Earlier entries win; later ones break ties.
- `columns` - the column definitions. Each sort entry looks up its column by `key`; an entry with no matching column is
  ignored. A column's `sortValue(row)` supplies the value to compare (otherwise its raw `value` / `row[key]`).
- `locale` - the language for text comparison (default: the runtime's). The table passes the active locale.

## Returns

A new sorted array; the input is untouched. If the sort list is empty or matches no column, the same input array is
returned (not a copy), so do not mutate it assuming it is new.

How values compare:

- numbers numerically, booleans as 0 and 1, `Date`s and date-like values by time;
- text with an `Intl.Collator` that ignores case and accents and sorts digit runs numerically, in the given locale;
- `null`, `undefined` and `""` always sort last, in both directions;
- equal values keep their original order (stable sort).

## Example

```ts
import { sortRows, type Column } from "march/table";

type Task = { title: string; due: string | null; priority: number };
const tasks: Task[] = [
  { title: "Task 10", due: "2025-06-01", priority: 2 },
  { title: "task 2", due: null, priority: 1 },
  { title: "Écrire", due: "2025-05-20", priority: 2 },
];
const columns: Column<Task>[] = [{ key: "title" }, { key: "due" }, { key: "priority" }];

// priority high to low, then title A-Z
sortRows(tasks, [{ key: "priority", dir: "desc" }, { key: "title", dir: "asc" }], columns, "en");
// Écrire, Task 10, task 2   (priority 2 first; "É" sorts with "e", before "T"; priority 1 last)

// null due dates stay last even when descending
sortRows(tasks, [{ key: "due", dir: "desc" }], columns);
```

## Common mistakes

- Expecting `sort` to be a column key: it is a list of `{ key, dir }` objects.
- Sorting by a computed column without `sortValue`: with no `key` and no value getter there is nothing to compare.
- Mutating the result when the sort list was empty: it is the very same array you passed in.
