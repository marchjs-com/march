# FieldRepeater

Repeatable groups of fields: "add another phone", shipping addresses, the guests of a booking, the line items of an
invoice. The value is an array of records (`bind:value`); you draw one row with a function that gets the row's value,
a setter and its index. Rows are added from a `template`, duplicated, removed and reordered — by dragging the grip
(march/behaviors/sortable) or with the move up / down buttons (RowTools). `min` and `max` switch remove and add off
with a hint. A new row rises in and takes the focus; a removed one fades and the rows under it glide up. An empty list
shows an empty state with the add button.

```tsx
import { FieldRepeater } from "march/entry";
import { TextInput, Select } from "march/forms";

let $phones = [{ kind: "mobile", number: "" }]
<FieldRepeater bind:value={$phones} template={() => ({ kind: "mobile", number: "" })} min={1} max={4}
  labels={{ add: "Add a phone", row: (n) => `Phone ${n}` }}>
  {(row, set) => [
    <Select value={row().kind} onChange={(kind) => set({ kind })} options={["mobile", "home", "work"]} />,
    <TextInput value={row().number} onChange={(number) => set({ number })} mask="(999) 999 99 99" />,
  ]}
</FieldRepeater>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `T[]` | `[]` | the records |
| `children` | `(row, setRow, index, tools) => node` | | one row; `row()` and `index()` are accessors; `setRow(record \| part \| (row) => row)` (a part is merged); `tools`: `remove()`, `duplicate()`, `move(d)` |
| `template` | `T` · `() => T` | | what a new row starts from (copied) |
| `min`, `max` | `number` | `0`, none | remove switches off at `min`, add at `max` (with a hint) |
| `addLabel` | `string` | "Add" | the add button's text |
| `sortable` | `boolean` | `true` | the drag grip and the move up / down buttons |
| `duplicable` | `boolean` | `true` | the duplicate button |
| `removable` | `boolean` | `true` | the remove button |
| `empty` | node · `false` | Empty with add | the empty state |
| `onAdd`, `onRemove` | `(row, index) => void` | | after a row is added (duplicate too) or removed |
| `icons` | `{ add, duplicate, up, down, remove, drag }` | | own icons |
| `labels` | `{ add, row(n), list, duplicate, remove, moveUp, moveDown, drag, empty, emptyText, max(n), min(n), added(n), removed(n), moved(n) }` | translated | every text |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, "enter" \| "leave" \| "move") => playback` | `rise` | how rows come, go and glide |
| `disabled`, `readonly`, `onChange`, `class` | | | locked: no add, no row tools |

Rows keep their own fields (and the focus) when they move: each row has a stable key while it lives.

## Accessibility

The list is a group named "Items" (`labels.list`); each row is a group named "Item 2" (`labels.row`), so a field
inside reads as "Item 2, Number". Every action is a real button with a name: Duplicate, Move up, Move down, Remove
(RowTools), and Add. Moving with the buttons keeps the focus on the moved row's button; a new row gets the focus in
its first field; after a removal the focus goes to the next row (or Add). The drag grip is for the pointer only: the
keyboard has the move buttons. A polite live region says "Item 3 added", "Item 2 removed", "Moved to position 1". At
`max` the add button is disabled and the hint says why. With reduced motion or `motion={false}` rows appear, go and
move without animation.

## Composed of

RowTools (drag grip, move up / down, remove), IconButton (duplicate), Button (add), Empty (the empty state),
LiveStatus (the announcements). Dragging is march/behaviors/sortable.
