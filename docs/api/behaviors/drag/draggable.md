`draggable(el, options)` turns an element into something the user can press and drag with a mouse, finger or pen. It
does not move anything itself: it starts a drag session on every press and reports how far the pointer has moved, and
you decide what that means (move a card, resize a column, pan a canvas). The same pointer logic is shared by March's
resize handles, column and tab reordering, tree and calendar items and canvas nodes.

## When to use

- Your own element that must react to dragging, with the movement reported to you: **draggable()**.
- A separator or splitter between panels: **resizeHandle()** (it adds keyboard control and ARIA).
- A value inside an area (a slider, a colour square, a timeline head): **track()**, which gives positions as 0–1
  fractions of the area.
- You already have your own `pointerdown` handler: call `pointerDrag(event, options)` from it.

## How it works

`draggable` adds one `pointerdown` listener to `el` and returns the function that removes it. It also works as an action:
`<div use:draggable={[draggable, { … }]}>`. On each press that passes the
filters it calls `pointerDrag(event, options)`, so every option of `pointerDrag` works here too: `threshold`, `hold`,
`scroll`, `edge`, `onStart`, `onMove`, `onEnd`, `onClick`.

Filters (a press that fails any of them starts nothing):

- `disabled()` returns true.
- A mouse press with a button other than `button` (default 0, the primary). Touch and pen always count.
- `handle`: a CSS selector; the press must be on it (or inside it). Default: anywhere on the element.
- `ignore`: a selector of parts that never start a drag. Default: `input, textarea, select, button, a[href]` and
  editable content inside the element, so clicking a button in a draggable row still clicks it.
- `onPress(event)` returns `false`.

What a session does: nothing happens until the pointer moves `threshold` pixels (default 4), so a click stays a click
and `onClick` fires; then `onStart(p)`, `onMove(p)` for each move and `onEnd(p, cancelled)`. The pointer is captured,
Escape cancels, and `scroll` (a scrolling container) is auto-scrolled when the pointer nears its edge (`edge`, default
48 px), with the scroll distance added to the deltas. The `DragPoint` `p` has `dx`, `dy` (px since the press), `di`
(dx along the writing direction: mirrored in right-to-left), `clientX`, `clientY` and the last `event`. On touch, set
`hold` (ms) so the drag starts only after a long press and a quick swipe still scrolls the page.

## Example

```tsx
import { draggable } from "march/behaviors/drag";

function Card() {
  let $x = 0;
  let $y = 0;
  let sx = 0, sy = 0;           // where the card was when the drag began
  return <div
    class="card"
    style={`transform: translate(${$x}px, ${$y}px)`}
    use:draggable={[draggable, {
      handle: ".grip",                                   // only the grip starts a drag
      onStart: () => { sx = $x; sy = $y; },
      onMove: (p) => { $x = sx + p.dx; $y = sy + p.dy; },
      onEnd: (_p, cancelled) => { if (cancelled) { $x = sx; $y = sy; } },   // Escape puts it back
    }]}
  >
    <span class="grip">⠿</span>
    <button>Edit</button>                                {/* a button keeps working: it is ignored */}
  </div>;
}
```

## Common mistakes

- Adding `p.dx` to the current position on every move: `dx` is measured from the press, so add it to the position
  saved in `onStart`.
- Expecting `onEnd` for a plain click: it is only called when the threshold was passed; use `onClick`.
- Forgetting `touch-action: none` in CSS on the draggable element when it should drag with a finger: the browser may
  otherwise scroll the page.
