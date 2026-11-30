`RowTools` is the small cluster of buttons at the end of a row in a list the person can edit: a drag grip, Move up,
Move down and Remove. It does not own the list; it draws the tools, switches the arrows off on the first and last row
when you tell it the row's `index` and the list's `count`, and calls your handlers. With `onReorder` it can also run
the whole drag-to-reorder interaction for a plain list. ListEditor, KeyValueEditor and RecordListEditor use it for
their rows; you use it when you build your own editable list (playlist tracks, menu items, form fields in a builder).

## When to use

- Your own list whose rows can be moved or removed: **RowTools** at the end of each row.
- A list of strings, key / value pairs or records: **ListEditor**, **KeyValueEditor**, **RecordListEditor** already
  include it.
- A single remove button on a tag: **Chip** with `onRemove`.
- A menu of many row actions (rename, duplicate, archive): a **Dropdown** or **ContextMenu**.

## How it works

RowTools runs once and returns a `span` with `role="group"` ("Row tools"). Each tool except the grip is an
`IconButton` with its name as `aria-label` and tooltip.

- `actions` picks the tools and their order. The default is up, down, remove; with `onReorder` it is drag, up, down,
  remove. A string of names works too (`"drag up down"`); unknown names are skipped.
- `index` and `count` (numbers or accessors) switch tools off: "up" on the first row, "down" on the last row, and the
  grip when there are fewer than two rows. `disabled` switches off all tools or some (`{ remove: () => n <= 1 }`). A
  tool that cannot act is disabled, not hidden, so the buttons never shift under the pointer.
- Clicking a tool calls `onUp` / `onDown` / `onRemove`, then `onAction(name)`.
- **Drag.** The grip is for pointer, touch and pen and is hidden from screen readers. With `onReorder(from, to)`,
  RowTools finds its row (the nearest `[data-m-row]`, else `li`) among its siblings, lifts it under the pointer, slides
  the rows in between by one row's height, and calls `onReorder` once on drop; Escape cancels and nothing is called.
  With `onGrab(e)` instead, you get the `pointerdown` and run your own drag (the row editors do, to show the new order
  in their data while dragging).

## Props

- `actions` — `("drag" | "up" | "down" | "remove")[]` or a string of names.
- `onUp`, `onDown`, `onRemove` — `() => void` for each tool.
- `onAction` — `(action) => void`, one handler for every tool, called after the specific one.
- `onReorder` — `(from, to) => void`, drag to reorder a plain list.
- `onGrab` — `(e: PointerEvent) => void`, start your own drag from the grip.
- `index`, `count` — the row's position and the list's length (numbers or accessors).
- `disabled` — `boolean`, accessor, or `{ drag?, up?, down?, remove? }`.
- `labels` — `{ drag, up, down, remove, group }`: names and tooltips (defaults "Drag to reorder", "Move up", "Move
  down", "Remove", "Row tools", translated).
- `icons` — `{ drag, up, down, remove }`: an icon, text, node or `() => node` each (a node is copied for every row).
- `size` — the IconButton size (`"xs"`, `"sm"`, `"md"`, `"lg"`).
- `danger` — the remove tool in the danger colour.
- `class` — on the group. Colour comes from `m:color`.

## Events

`onUp`, `onDown`, `onRemove` and `onAction(action)` on a click (or Enter / Space); `onReorder(from, to)` once per
completed drag; `onGrab(e)` on the grip's `pointerdown`.

## Example

```tsx
import { RowTools } from "march/ui";
import { For } from "march";

function Playlist() {
  let $tracks = ["Intro", "Morning light", "Long road", "Outro"];
  const move = (from: number, to: number) => {
    const next = [...$tracks];
    const [t] = next.splice(from, 1);
    next.splice(to, 0, t!);
    $tracks = next;
  };
  return <ol class="playlist">
    <For each={$tracks}>{(track, i) =>
      <li data-m-row>
        <span>{track()}</span>
        {/* name the row so "Remove" is not ambiguous for screen readers */}
        <RowTools index={i} count={() => $tracks.length} danger
          labels={{ remove: () => `Remove ${track()}` }}
          onUp={() => move(i(), i() - 1)} onDown={() => move(i(), i() + 1)}
          onRemove={() => { $tracks = $tracks.filter((_, k) => k !== i()); }}
          onReorder={(from, to) => move(from, to)} />
      </li>}
    </For>
  </ol>;
}
```

## Accessibility and keyboard

The tools sit in a `group` named "Row tools"; each is a button with its name as `aria-label` and tooltip, reachable
with Tab and pressed with Enter or Space. Rows often look alike, so name the row in `labels` ("Remove Morning light").
The drag grip is not focusable and is hidden from assistive technology: the keyboard way to reorder is Move up / Move
down, so keep them in `actions` whenever the grip is there.

## Common mistakes

- Leaving out `index` and `count`: the arrows never switch off at the ends.
- Showing only the grip (`actions="drag"`): keyboard and screen reader users cannot reorder.
- Using `onReorder` on rows that are not siblings with the same tag (or `data-m-row`): RowTools cannot find the list.
- Capturing the position once (`const n = i()` when the row is created) and using `n` in `onRemove`: after a move the
  row removes the wrong item; read `i()` inside the handler.
