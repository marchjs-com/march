`pointerDrag` runs one pointer drag, from the moment you pass it a `pointerdown` event until the pointer is released. It
is the single piece of code March's own components use to move and resize things (DataGrid column widths, Scheduler
events, Gantt bars, TreeView and FileManager items). It does not move anything itself: it measures how far the pointer
has travelled and tells you through callbacks, and you decide what that distance means (set a width, translate a card,
reorder a list).

## When to use

- Your own component or action needs to drag or resize something and report distances: **pointerDrag**.
- You only want an element to follow the pointer visually, with bounds and a spring back: the `drag` action
  (`<div use:drag={{ axis: "x" }} />`).
- A sortable list, a kanban board or a drop zone: use the `march/behaviors` drag-and-drop helpers; they are built on
  `pointerDrag`.

## How it works

You call it from a `pointerdown` handler and keep the returned `stop()` function. It then listens on the document for
`pointermove`, `pointerup`, `pointercancel` and the Escape key, and cleans all of that up when the drag ends.

- **Threshold.** Nothing starts until the pointer has moved `threshold` px (default 4) from where it went down. If it is
  released earlier, `onClick` is called instead, so a click on a draggable item stays a click.
- **Capture.** The element that received `pointerdown` captures the pointer, so the drag keeps working when the pointer
  leaves it or the window.
- **Touch hold.** With `hold: 300`, a finger must rest 300 ms before the drag begins. A finger that moves earlier is
  left to the page, so it scrolls. Mouse and pen are not affected.
- **Auto-scroll.** With `scroll: container`, the container scrolls when the pointer comes within `edge` px (default 48)
  of its edges, on the motion clock (so global pause and speed apply). The reported `dx` / `dy` include that scroll, so
  positions stay correct.
- **Cancel.** Escape, `pointercancel` or calling `stop()` ends the drag with `cancelled = true`. `onEnd` is only called
  if the drag had actually started.

## Parameters

- `down` — the `PointerEvent` of `pointerdown`.
- `options.threshold`, `hold`, `scroll`, `edge` — as above.
- `options.onStart(p)`, `onMove(p)` — called when the threshold is passed and on every move.
- `options.onEnd(p, cancelled)` — called once at the end.
- `options.onClick(e)` — pointerup before the threshold.

Each `p` is a `DragPoint`: `dx`, `dy` (distance since the start, plus scroll change), `di` (`dx` along the writing
direction: positive toward the inline end, so it flips in RTL), `clientX`, `clientY` and the last `event`.

## Returns

A function `() => void` that stops the drag as cancelled. Safe to call at any time, also after the drag ended.

## Example

```tsx
import { pointerDrag } from "march/motion";

function ResizableColumn(props: { width: number; onResize: (w: number) => void }) {
  let $w = props.width;
  const start = (down: PointerEvent) => {
    const w0 = $w;
    pointerDrag(down, {
      threshold: 2,
      // di follows the writing direction, so the handle also works in RTL
      onMove: (p) => { $w = Math.max(48, w0 + p.di); },
      onEnd: (_p, cancelled) => { if (cancelled) $w = w0; else props.onResize($w); },
    });
  };
  return (
    <div style={{ width: `${$w}px` }} class="col">
      <span class="col-handle" on:pointerdown={start} />
    </div>
  );
}
```

## Common mistakes

- Calling it from `pointermove` or `click`: it needs the original `pointerdown` event for the pointer id and start point.
- Forgetting that `onEnd` is not called for a plain click: handle that case in `onClick`.
- Using `dx` for something that must work in RTL: use `di`.
- Scrolling containers: pass `scroll` only for the element that actually scrolls, not its parent.
