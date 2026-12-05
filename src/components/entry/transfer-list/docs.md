# TransferList

Two lists side by side: the items still available and the ones chosen. Check items and move them across with the
buttons in between (or move them all), press Enter or double click to move one, drag them between the lists, and drag
the chosen ones into order (Alt + ↑ / ↓ from the keyboard). Each list has a title with a count, a search and a
select-all box. The value is the chosen keys, in their order. Moved items glide to their new places; on a narrow
screen the two lists stack and the arrows point down.

```tsx
import { TransferList } from "march/entry";

const cities = [
  { key: "ist", label: "İstanbul", hint: "Marmara" },
  { key: "ank", label: "Ankara", hint: "İç Anadolu" },
  { key: "izm", label: "İzmir", hint: "Ege" },
  { key: "ant", label: "Antalya", hint: "Akdeniz", disabled: true },
];
let $route: string[] = ["izm"]
<TransferList items={cities} bind:value={$route} max={3} labels={{ available: "Cities", chosen: "Route" }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `TransferItem[]` / accessor | | `{ key, label, hint?, icon?, disabled?, data? }`; a disabled item stays on its side |
| `value`, `bind:value` | `string[]` | `[]` | the chosen keys in order (also a signal, or `value` + `onChange`) |
| `max` | `number` | | most chosen items; a larger move is cut and said |
| `search` | `boolean` | `true` | a search above each list (accent / case / Turkish-i insensitive) |
| `moveAll` | `boolean` | `true` | the "move all" buttons |
| `reorder` | `boolean` | `true` | drag between the lists, drag to reorder the chosen list, Alt + ↑ / ↓ |
| `height` | `number` | `280` | px height of each list's scroll area |
| `size` | `sm` · `md` | `md` | row size |
| `renderItem` | `(item, { side, checked, active, index }) => node` | | the inside of a row, after its checkbox |
| `empty` | `(side, query) => node` | | own empty state of a list |
| `icons` | `{ toChosen, allToChosen, toAvailable, allToAvailable }` | chevrons | own icons of the move buttons (mirrored in RTL) |
| `motion` | `glide` · `none` · `false` · `(el, from) => playback` | `glide` | how moved items travel (`from`: the old box, null for a new row) |
| `labels` | `TransferListLabels` | translated | titles, counts, search, buttons, announcements, empty states |
| `onMove` | `(keys, to) => void` | | after every move |
| `disabled`, `readonly`, `invalid`, `name`, `id`, `aria-label`, `labelledby`, `describedby`, `class` | | | as on every control; `name` adds a hidden input with the keys joined by commas |

## Accessibility

Each list is a multi-select `listbox` named by its title; every row is an `option` whose `aria-selected` says whether it
is checked (the drawn checkbox is decoration). One Tab stop per list: ↑ / ↓ / Home / End move between rows, Space
checks, Enter moves the row to the other list, Alt + ↑ / ↓ moves a chosen row up or down. The select-all box is a real
checkbox (mixed while some are checked) named "Select all: <title>". The move buttons are a named group of IconButtons,
switched off while they have nothing to move. Every move, reorder and a cut by `max` is said in a polite live region.
With reduced motion or `motion={false}` nothing glides. The arrows mirror in right-to-left and turn downwards when the
lists stack.

## Composed of

OptionList (each list), Checkbox (the row marks and the select-all box), SearchBox (the searches), IconButton (the
move buttons), Empty (empty lists); the sortable behavior (dragging) and the motion engine (glide).
