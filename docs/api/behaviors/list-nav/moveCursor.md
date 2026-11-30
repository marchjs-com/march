`moveCursor(input)` answers one question for keyboard navigation of a list or grid: "the cursor is on item `index`, the
user pressed `key`, which item is next?" It is a pure function: no DOM, no signals, no side effects. You give it the
key, the current index and the size of the collection, and it returns the new index, or `null` when the key is not a
navigation key. `listNav()`, DataGrid, TreeView, pickers and the command palette all use it, so their keys behave the
same.

## When to use

- Your own list, grid or gallery with a "current item" (an index), moved with the arrows: **moveCursor()**.
- Options shown under a text field with `aria-activedescendant`, wrapped in a ready keydown handler: **listNav()**.
- Moving real focus among buttons: `rovingFocus()`.

## How it works

The input is one object:

- `key` — the `KeyboardEvent.key`; `index` — the current item (clamped into range); `count` — how many items.
- `columns` — items per row in a wrapped grid. 1 (default) is a plain vertical list.
- `page` — items (rows, in a grid) for PageUp / PageDown. Default 10.
- `ctrl` — true when Ctrl / Cmd is held: Home and End then go to the first and last item of the whole collection.
- `rtl` — right-to-left: ArrowLeft and ArrowRight swap in a grid.

Results, always clamped to `0 … count − 1` and never wrapping:

- ArrowDown / ArrowUp: one row down / up (`index ± columns`).
- ArrowRight / ArrowLeft: one item along the row, but only in a grid (`columns > 1`); in a plain list they return `null`
  so the key stays free (for example to move the caret).
- Home / End: the start / end of the current row; of the whole collection with `ctrl` or in a plain list.
- PageDown / PageUp: `page` rows down / up.
- Any other key, or `count <= 0`: `null`.

## Example

```ts
import { moveCursor } from "march/behaviors/list-nav";

// a gallery with 4 thumbnails per row and 30 items
const next = (key: string, index: number, ctrl = false) =>
  moveCursor({ key, index, count: 30, columns: 4, page: 3, ctrl });

next("ArrowRight", 5);        // 6
next("ArrowDown", 5);         // 9   (one row down)
next("ArrowDown", 29);        // 29  (clamped: never wraps)
next("Home", 6);              // 4   (start of its row)
next("Home", 6, true);        // 0   (Ctrl: start of the collection)
next("a", 6);                 // null (not a navigation key)
```

## Common mistakes

- Treating `null` as "stay": it means "not my key"; leave the event alone so the browser or another handler gets it.
- Expecting wrap-around: it clamps; `listNav()` adds looping on top.
- Passing the pixel width as `columns`: it is the number of items per row.
