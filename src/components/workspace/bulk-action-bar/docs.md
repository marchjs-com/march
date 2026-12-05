# BulkActionBar

The bar of a selection: how many items are selected, "Select all N", clear, and what to do with them. It slides in
with the first selected item and out when the selection empties. The actions are an `OverflowToolbar`: those that do
not fit go to its More menu, lowest `priority` first. It only reads a count, so any selection works: checkboxes in a
table, `march/behaviors/lasso` on a grid of files, a long press in a list.

```tsx
import { BulkActionBar } from "march/workspace";
import { lasso } from "march/behaviors/lasso";

let $sel: string[] = []
<div use:lasso={{ selected: () => $sel, onChange: (k) => $sel = k }}>…tiles with data-key…</div>
<BulkActionBar count={$sel.length} total={files.length} onSelectAll={() => $sel = files.map((f) => f.id)}
  onClear={() => $sel = []}
  actions={[
    { id: "share", label: "Share", icon: "lucide:share-2", onSelect: share, priority: 2 },
    { id: "move", label: "Move", icon: "lucide:folder-input", onSelect: move },
    { id: "delete", label: "Delete", icon: "lucide:trash-2", danger: true, onSelect: remove, priority: 3 },
  ]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `count` | `number` / accessor | | selected items; the bar shows while it is above 0 |
| `total` | `number` | | with `onSelectAll`: "Select all N" while not all are selected |
| `actions` | `ToolbarItem[]` | `[]` | `{ id, label, icon, onSelect, danger, priority, showLabel, disabled, command }` |
| `onSelectAll`, `onClear` | `() => void` | | the select-all button; the clear button and Escape inside the bar |
| `placement` | `floating` · `inline` | `floating` | a raised bar pinned to the bottom of its scroll area, or a strip in the flow |
| `roll` | `boolean` | `true` | the count rolls like an odometer (CountRoll) |
| `labels` | `{ selected(n), selectAll(n), clear, bar }` | translated | every text |
| `clearIcon` | icon | × | the clear button's icon |
| `end` | node | | content after the actions that never collapses |
| `motion` | `slide` · `fade` · `none` · `false` · `(el, shown) => playback` | `slide` | how it comes and goes |
| `class` | | | |

## Accessibility

The bar is a `section` named "Bulk actions" (translated, `labels.bar`), and its actions are a toolbar with one Tab
stop and arrow keys (OverflowToolbar). The visible count rolls; a polite live region says the whole sentence ("3
selected") once per change. The clear button is named "Clear selection"; Escape anywhere inside the bar clears too.
While nothing is selected the bar is `hidden`, so it is out of the tab order. With reduced motion or `motion={false}` it
appears and goes without movement.

## Composed of

OverflowToolbar (actions and their More menu), Button (select all), IconButton (clear), CountRoll (the number).
