# GroupedList

A long list in groups — contacts by letter, tasks by status, files by type — whose headers stick to the top while their
group scrolls past. Groups come from a key function (`groupBy`; by default the first letter of each item's title, in
the locale's alphabet) or are given (`groups`). Each header folds its group and shows its count; opening it slides
the rows back in. `index` adds an IndexRail that jumps between groups and follows the scroll. Rows are ListRows built
from the item's `title` / `sub` / `lead` / `trail` (or your own `row`), selection is single or multiple, and
`sortable` lets people drag rows within and between groups (pointer and keyboard; march/behaviors/sortable).

```tsx
import { GroupedList } from "march/workspace";
import { applyDrop } from "march/behaviors/sortable";

<GroupedList items={contacts} index height="28rem" selection="multiple" bind:value={$picked}
  title={(c) => c.name} sub={(c) => c.phone} lead={(c) => <Avatar name={c.name} size="sm" />} />

// a board in groups: drag tasks between statuses
let $groups = [{ id: "todo", title: "Yapılacak", items: [...] }, { id: "doing", title: "Sürüyor", items: [...] }]
<GroupedList groups={$groups} sortable onDrop={(d) => {
  const next = applyDrop(Object.fromEntries($groups.map((g) => [g.id, g.items])), d, (t) => t.id)
  $groups = $groups.map((g) => ({ ...g, items: next[g.id] }))
}} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `T[]` | | grouped by `groupBy` |
| `groupBy` | `(item) => string` | first letter of the title | the group key |
| `groups` | `{ id, title, items }[]` | | given groups (kept in order), instead of `items` |
| `groupOrder` | `asc` · `desc` · `none` · compare | `asc` | order of grouped keys (locale-aware, "#" last) |
| `groupTitle` | `(id, items) => node` | title or id | header content |
| `itemKey` | `(item) => string` | `id` | stable key |
| `title`, `sub`, `lead`, `trail` | `(item) => node` | the item's fields | the ListRow's slots |
| `row` | `(item, { selected, group }) => node` | | your own row instead of the ListRow |
| `onOpen` | `(item) => void` | | a row is clicked / activated |
| `selection` | `none` · `single` · `multiple` | `none` | rows become toggles |
| `value` / `bind:value` | `string[]` | `[]` | selected keys |
| `collapsible` | `boolean` | `true` | headers fold their group |
| `collapsed`, `onCollapsedChange` | `string[]`, `(ids) => void` | | folded groups (controlled) |
| `counts` | `boolean` | `true` | the count beside each header |
| `index` | `boolean` | `false` | an IndexRail beside the list |
| `sortable`, `onDrop` | `boolean`, `(drop) => void` | `false` | drag rows (a grip appears); `drop.from` / `to` are group ids |
| `empty` | node | Empty | shown when there are no items |
| `height` | CSS length | | the list scrolls inside this height |
| `size` | `sm` · `md` · `lg` | `md` | row size |
| `labels` | `{ list, empty, count(n) }` | translated | every text |
| `motion` | `boolean` | `true` | rows slide in when a group opens; drops glide |
| `class` | | | |

## Accessibility

The scrolling list is a `region` named "List" (translated). Each header is a heading (`h3`) holding a button with
`aria-expanded` and `aria-controls` for its group; the count is read as "12 items". One Tab stop: the arrow keys move
between headers and rows (roving focus). Selectable rows are buttons with `aria-pressed`. With `sortable`, rows are
focusable and Space lifts one, the arrows move it (the side arrows move it to the previous / next group), Space drops
it and Escape puts it back — each step is announced. The IndexRail is a slider of its own. With reduced motion or
`motion={false}` nothing slides.

## Composed of

ListRow (rows), Badge (counts), Empty (no items), IndexRail (`index`), the sortable and roving-focus behaviors, `play`
on the motion engine.
