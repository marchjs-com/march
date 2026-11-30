`arrowStep(event, rtl?)` translates a key press into "how far to move": the keyboard counterpart of dragging. Pass it
a `keydown` event from a slider, a colour area or any control you drag with `track()`, and it tells you the step for
the arrow, Page, Home or End key, or `null` when the key is none of those.

## When to use

- Keyboard support for a control that is also dragged with the mouse (a custom slider, a two-axis picker): **arrowStep**.
  A drag-only control is not usable without a mouse, so this is part of making it accessible.
- A ready-made separator: `resizeHandle()` already handles keys for you.
- Moving focus between buttons or list items: `rovingFocus()` / `listNav()`.

## How it works

It reads `e.key` and `e.shiftKey` and returns `{ dx, dy, home?, end? }`:

- `ArrowRight` / `ArrowLeft`: `dx` of +1 / −1 (swapped when `rtl` is true, so "right" still means the visual right
  and the value grows toward the inline end).
- `ArrowUp` / `ArrowDown`: `dy` of −1 / +1.
- With Shift held, the arrow steps are 10 instead of 1.
- `PageUp` / `PageDown`: `dy` of −10 / +10 (always the big step).
- `Home` / `End`: `home: true` / `end: true` with a zero step; you jump to the minimum or maximum yourself.
- Any other key: `null`.

It does not call `preventDefault()` and does not move anything: multiply the step by your own unit and apply it.

## Example

```ts
import { arrowStep } from "march/behaviors/drag";

// a 2-D picker: x and y in 0..100
function onKey(e: KeyboardEvent, pos: { x: number; y: number }, set: (x: number, y: number) => void, rtl = false) {
  const s = arrowStep(e, rtl);
  if (!s) return;                       // not a navigation key: leave it alone
  e.preventDefault();                   // we handled it: do not scroll the page
  if (s.home) return set(0, 0);
  if (s.end) return set(100, 100);
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  set(clamp(pos.x + s.dx), clamp(pos.y + s.dy));
}
```

## Common mistakes

- Forgetting `preventDefault()`: arrow keys scroll the page as well.
- Ignoring `rtl` in right-to-left layouts: the horizontal arrows would feel reversed.
- Treating `dy` as screen-up positive: ArrowUp gives −1, matching screen coordinates where y grows downward.
