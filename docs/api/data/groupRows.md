`groupRows(rows, levels, options?)` turns a flat list of rows into a **grouped, flattened list**: for every group a
header item (with the group's value, row count and totals), followed, while the group is open, by its sub-groups or its
rows. A table or list can then draw this one list top to bottom, with indentation from `depth`. It is the engine under
DataGrid's row grouping, and it is pure (no DOM, no signals).

## When to use

- A grid, list or report grouped by one or more columns ("by department, then by year") with collapsible groups and
  totals per group.
- Only totals over all rows: `aggregate` / `aggregates`.
- Grouping without headers or collapsing: a plain `Map` or `Object.groupBy` is enough.

## How it works

- `levels` are the grouping levels in order (outer first). Each has a `key` (an id and label for the level), a
  `value(row)` that reads the group value, and optionally a `label(value)` function for display (it does not affect
  grouping). Every header carries the result as `label`: `label(value)`, or the value itself without a `label` function.
- Rows are bucketed **in the order of their first appearance**, and keep their order inside a group. To order the
  groups, sort the rows before. `Date` values group by timestamp; `null` and `undefined` group together.
- The result is a list of two item kinds. A **header** `{ kind: "group", id, level, depth, value, label, rows, count,
  aggregates, open }`: `id` is the path of values ("Sales/2026"), `rows` all rows in the group including sub-groups,
  `aggregates` the totals you asked for. A **row** `{ kind: "row", row, depth }` where `depth` equals the number of levels.
- Collapsing: `options.collapsed(id)` returning true marks the group closed (`open: false`) and its content is left out
  of the list. Keep the set of collapsed ids in a signal and recompute the list from it.
- `options.aggregates` is the same list of `GroupAggregate` as `aggregates()`, computed for every group.

## Parameters

- `rows` — the rows to group.
- `levels` — `GroupLevel[]`: `{ key, value, label? }`.
- `options.aggregates` — figures per group.
- `options.collapsed` — `(id) => boolean`.

## Returns

`GroupItem[]`: headers and rows in display order.

## Example

```tsx
import { groupRows } from "march/data";
import { For } from "march";

const people = [
  { name: "Ada", dept: "R&D", salary: 90 },
  { name: "Bo", dept: "Sales", salary: 60 },
  { name: "Cy", dept: "R&D", salary: 80 },
];
let $closed = new Set<string>();

const $items = groupRows(people, [{ key: "dept", value: (p) => p.dept }], {
  aggregates: [{ key: "payroll", value: (p) => p.salary, aggregate: "sum" }],
  collapsed: (id) => $closed.has(id),
});

export const List = () => (
  <ul>
    <For each={$items}>
      {(item) => (
        <li style={{ paddingLeft: `${item().depth * 16}px` }}>
          {item().kind === "group"
            ? <button on:click={() => { const s = new Set($closed); const id = (item() as any).id; s.has(id) ? s.delete(id) : s.add(id); $closed = s; }}>
                {(item() as any).value}: {(item() as any).aggregates.payroll}
              </button>
            : (item() as any).row.name}
        </li>
      )}
    </For>
  </ul>
);
```

## Common mistakes

- Expecting it to sort the groups: it keeps first-seen order.
- Mutating the `collapsed` set: replace it (`$closed = new Set(...)`) so the list recomputes.
- Reading `rows` of a header as only its direct children: it holds every row below it.
