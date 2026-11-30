`OverflowToolbar` is a one-line toolbar (the bar above an editor, a table or a canvas) that adapts to its width. It
never wraps and never squeezes its buttons: when there is not enough room, the items with the lowest `priority` move
into a "More" menu (⋯) at the end, and they come back with a short animation when room returns. Each item is either a
plain button you describe (`label`, `icon`, `onSelect`) or a **command id** from the Command manager, in which case the
label, icon, shortcut, availability, permission and busy state come from the command, so the palette, menus and this
toolbar always show the same thing.

## When to use

- A row of tools that must fit narrow and wide screens alike: **OverflowToolbar**.
- Two to four related buttons that always fit: **ButtonGroup** (simpler, no measuring).
- A list of commands behind one button: **Menu**.
- The undo / redo pair alone: **UndoRedo** (or put the `undo` / `redo` commands in this toolbar).

## How it works

The toolbar is a `<div role="toolbar">` with three parts: the items row, the More button and an optional `end` slot.

- **Binding.** Every non-separator item is bound with `commandBinding`: your own `label`, `icon`, `shortcut`,
  `disabled` and `onSelect` win; what you leave out comes from the command `command` names. An item whose command the
  user may not see (no permission) is left out entirely. An item naming a command that is not registered is shown but
  disabled until the command appears.
- **Fitting.** The row's width is observed. When it changes, the toolbar measures every item and hides (with the
  `hidden` attribute) the lowest-priority ones until the rest plus the More button fit. A separator counts with the
  priority of the item before it, and a separator left next to a hidden item or at an edge is hidden too.
- **The More menu.** It is a `Menu` (ghost, small, icon ⋯, opening at `bottom-end`) that lists exactly the hidden
  items, in order, with their icons, shortcuts, `danger` and disabled state; separators become menu separators. The
  More button itself is hidden when nothing overflows.
- **Buttons.** An item with an icon is icon-only (an `IconButton` named by its label plus shortcut, with a `Tooltip`)
  unless `showLabel`; otherwise a ghost `Button` with the label. `pressed` makes it a toggle (`aria-pressed`),
  `shortcut` sets `aria-keyshortcuts`, a busy command adds `is-busy`.
- **Keyboard.** The toolbar has one Tab stop; ← → Home End move between the visible enabled buttons, including the
  More button (mirrored in right-to-left pages).

## Props

- `items` — required. A list or accessor of `ToolbarItem`s: `{ id, label?, icon?, onSelect?, command?, pressed?,
  disabled?, shortcut?, priority?, showLabel?, danger?, separator? }`. `id` names the item. `priority` (default 0):
  higher stays visible longer. `separator: true` makes a vertical divider (other fields ignored). `label`, `pressed`
  and `disabled` may be accessors. `shortcut` is displayed only.
- `label` — required. The toolbar's accessible name ("Document tools").
- `size` — `"sm"` (default) or `"md"`; the buttons follow it.
- `end` — content after the items that never overflows (a search field, a save status).
- `moreLabel` — name of the More button and its menu. Default "More actions" (translated).
- `moreIcon` — icon of the More button. Default: three dots.
- `tooltips` — `false` removes the tooltips of icon-only buttons; their accessible names stay. Default `true`.
- `motion` — how an item comes back from the More menu: `"pop"` (default), `"fade"`, `"none"` / `false`, or
  `(el) => …` to run your own animation.
- `class` — extra classes on the toolbar. `m:color` sets the accent colour.

## Example

```tsx
import { OverflowToolbar } from "march/ui";
import { command } from "march/managers/command";
import { plus, columns, trash, search, save } from "march/icons";

// a command: its title, icon, shortcut and availability show in the toolbar, menus and palette
command({ id: "doc.save", title: "Save", icon: save, shortcut: "mod+s", run: () => api.save() });

function EditorBar(props: { create: () => void; remove: () => void }) {
  let $split = false;
  return <OverflowToolbar label="Document tools" items={[
    { id: "new", label: "New", icon: plus, onSelect: props.create, priority: 10 },
    { id: "save", command: "doc.save", priority: 9, showLabel: true },
    { id: "sep1", separator: true },
    // a toggle: aria-pressed follows the signal
    { id: "split", label: "Split view", icon: columns, pressed: () => $split, onSelect: () => { $split = !$split; } },
    { id: "delete", label: "Delete", icon: trash, danger: true, onSelect: props.remove },
  ]} end={<input type="search" placeholder="Find" aria-label="Find in document" />} />;
}
```

## Accessibility and keyboard

`role="toolbar"` with `aria-label`. One Tab stop: ← and → (swapped in right-to-left text), Home and End move among the
buttons, the More button included; hidden and disabled buttons are skipped. Toggles use `aria-pressed`, shortcuts are
exposed with `aria-keyshortcuts`, icon-only buttons always have a name (label plus shortcut) and show a tooltip on
hover and focus. Items that moved into the More menu are reachable there as menu items.

## Common mistakes

- Giving every item the same priority: then they overflow simply from the end. Rank the important ones higher.
- Expecting an item's `shortcut` to bind the key: the toolbar only displays it (tooltip, `aria-keyshortcuts`, menu).
- Relying on the pressed state inside the More menu: an overflowed toggle shows as a plain menu entry without a check
  mark; give important toggles a high priority.
