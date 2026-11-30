`Kanban` draws a board of columns ("To do", "In progress", "Done") with cards in them, and lets people move a card to
another column by dragging it or from the keyboard. Each column has a head with a coloured dot, its title and the
number of cards. The board never moves a card by itself: it tells you which card went where through `onMove`, you
update your data, and the board draws the new columns. That keeps the truth in one place (your signal, your server).

## When to use

- Work items that pass through stages (tasks, support tickets, a hiring pipeline, orders): **Kanban**.
- One list of strings that people reorder, add to and remove from: **ListEditor**, not a board.
- A read-only overview of counts per stage: a **BarList** or **StatTile** row is lighter.
- Events in time order: **Timeline**.

## How it works

`Kanban` runs once. The columns are drawn from `columns` inside one live block: when `columns` is a signal or an
accessor and it changes, the whole board is drawn again from the new array. Nothing inside a column is watched on its
own, so a change means a new `columns` value (a new array with new `items` arrays), not a mutation of the old one.

- Each column renders as a `<section data-col="<id>">` with a `PanelHeader` head (dot · title · count) and a list of
  cards. A card is an `<article tabindex="0" data-key="<key>">` whose content comes from `card(item)`.
- Without `card`, a card shows the item's `title`, else its `label`, else the item turned into text. Without
  `itemKey`, the key is the item's `id` (else the item as text). The key is written to `data-key` and is used to put
  the focus back on a card after a keyboard move.
- Dragging uses March's drag behavior, not HTML5 drag and drop. A mouse or pen drag starts at once; on touch a long
  press (250 ms) starts it, so a finger can still scroll the board. While dragging, a copy of the card follows the
  pointer, the original is dimmed (`is-dragging`) and the column under the pointer is marked (`is-over`). Escape
  cancels. Dropping on another column calls `onMove(item, fromId, toId)`; dropping on the same column or outside the
  board does nothing.
- Alt+← / Alt+→ on a focused card calls `onMove` with the column to the left / right (nothing past the first or last
  column). After you redraw, the focus returns to the moved card.
- The drag listeners belong to the component's owner and are removed when the board leaves the page.
- The board is a CSS grid of columns at least 15rem wide; on a narrow screen it scrolls sideways instead of
  squeezing them.

## Props

- `columns` — the board: an array, signal or accessor of `{ id, title, tone?, color?, items }`. `id` is the string
  `onMove` reports; `title` is text or a node (a text title also names the section with `aria-label`); `items` is the
  column's array of items.
  - `tone` — the dot's colour family: `"primary"`, `"info"`, `"success"`, `"warn"` (anything else falls back to a
    neutral dot).
  - `color` — any theme colour token (`"brand-orange"`, `"cat-3"`…); it wins over `tone`.
- `card` — `(item) => node`: the content of a card. Default: `title`, else `label`, else the item as text.
- `itemKey` — `(item) => string`: a stable key per item. Default: `item.id`.
- `onMove` — `(item, from, to) => void`: a card was dropped on another column or moved with Alt+arrows. `from` and
  `to` are column ids.
- `dot` — `true` (default) draws a StatusDot before each title, `false` removes it, `(column) => node` draws your own
  mark there.
- `count` — `true` (default) shows the number of cards in a Badge, `false` hides it, `(column) => node` puts your own
  content in the Badge (`"3 / 5"` for a work-in-progress limit).
- `animate` — `true` (default): cards scale in when they appear. `false` turns that off (class `is-still`).
- `class` — extra classes on the board.

## Events

`onMove(item, from, to)` is the only event. Update the columns inside it; if you do nothing, the card stays where it
was. You can also refuse a move (a column that is full, a missing permission) by simply not updating.

## Example

```tsx
import { Kanban } from "march/data";

type Task = { id: string; title: string; owner: string };
type Column = { id: string; title: string; tone?: string; items: Task[] };

function SprintBoard() {
  let $board: Column[] = [
    { id: "todo", title: "To do", tone: "info", items: [{ id: "t1", title: "Login form", owner: "Ada" }] },
    { id: "doing", title: "In progress", tone: "warn", items: [] },
    { id: "done", title: "Done", tone: "success", items: [] },
  ];
  // the board only reports the move: build new arrays so the board redraws
  const move = (task: Task, from: string, to: string) => {
    if (to === "doing" && $board.find((c) => c.id === "doing")!.items.length >= 3) return; // WIP limit
    $board = $board.map((c) =>
      c.id === from ? { ...c, items: c.items.filter((t) => t.id !== task.id) }
      : c.id === to ? { ...c, items: [...c.items, task] }
      : c);
  };
  return <Kanban
    columns={$board}
    itemKey={(t) => t.id}
    card={(t) => <div><strong>{t.title}</strong><p>{t.owner}</p></div>}
    count={(col) => (col.id === "doing" ? `${col.items.length} / 3` : String(col.items.length))}
    onMove={move}
  />;
}
```

## Accessibility and keyboard

Each column is a `<section>` named by its title (when the title is text). Cards are focusable with Tab; Alt+← and
Alt+→ move the focused card to the neighbouring column, so the board works without a pointer. The drag copy is not
focusable. Escape cancels a drag. Put meaningful text in `card` (not only an icon), because that text is what a screen
reader reads for a card.

## Common mistakes

- Expecting the board to move the card: it only calls `onMove`. Without an update in `onMove`, nothing changes.
- Mutating the arrays (`col.items.push(task)`): the board does not see it. Assign a new `columns` value.
- Passing the columns as a plain array that you later change by hand: give a signal (`columns={$board}`) or an
  accessor so the board redraws.
- Using non-unique column ids: `onMove` and the drop target rely on them.
- Putting buttons inside a card and expecting them to stay clickable on touch during a long press: the long press
  starts a drag; keep card actions few and large.
