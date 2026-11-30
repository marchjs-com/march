`ResizeHandle` is the thin strip you grab to change the size of something: the edge of a sidebar, the border between
two panes, the side of a table column, the corner of a window. It sits on an edge of the thing it resizes, is
invisible at rest (or a hairline) and shows a line when you hover it, focus it or drag it, with the right resize cursor.
Give it the current size (`value`) and a way to apply a new one (`set`) and it becomes a complete separator: it can
be dragged, stepped with the arrow keys, sent to its limits with Home / End and reset with Enter or a double click, and
it tells screen readers its current value. Without `value` and `set` it is only the grip, for a component that runs its
own gesture.

## When to use

- A sidebar, a bottom panel or a column whose size the user changes: **ResizeHandle** with `value` + `set`.
- Two panes that share a space by percentage: **Splitter** already does it (it uses a ResizeHandle between the panes).
- Many panels in a dock-style layout: **DockLayout**.
- A floating box that moves and resizes from every edge and corner: **Window**.
- The same behaviour on an element you draw yourself: the `resizeHandle(el, options)` behavior from
  `march/behaviors/resize-handle`, which this component wraps.

## How it works

The handle is a `<span class="m-resize-handle">` positioned absolutely on an edge of its **positioned** parent (the
parent needs `position: relative` or similar). Its hit strip is 9 px wide (17 px on touch screens) and centred on the
edge; the visible line is 2 px in the accent colour.

`ResizeHandle` never stores the size. While you drag, it computes `start value + pointer distance × scale`, clamps it to
`min` / `max` and calls `set(v, false)` on every move; when the drag ends it calls `set(value, true)` once, which is the
moment to save. Escape during a drag restores the size it started with. On the keyboard each step calls
`set(v, true)`. It follows the writing direction: on an `end` edge in a right-to-left page, dragging to the left grows
the thing. For `start` and `top` edges `invert` is on by default, because dragging toward the start makes the thing
bigger there. While dragging it has the class `is-dragging`.

A corner edge (`"bottom-end"` and so on) is always a bare grip, because a corner changes two sizes; the owner handles
the pointer events and may pass `onStep` for the keyboard.

## Props

- `edge` — where it sits: `"end"` (default), `"start"`, `"top"`, `"bottom"`, a corner (`"top-start"`, `"top-end"`,
  `"bottom-start"`, `"bottom-end"`), or `"between"`: in the normal flow between two flex items (like a splitter bar).
- `value` — the current size, in any unit (px, percent). A number or an accessor; in JSX `value={$width}` stays live.
- `set` — `(v, done) => void`: apply the new size, already clamped; `done` is true at the end of a drag and on each key.
- `min`, `max` — limits (also `aria-valuemin` / `aria-valuemax`, and where Home / End go).
- `step` — keyboard step, default `16`. `bigStep` — Shift + arrow and Page Up / Page Down, default 4 × `step`.
- `scale` — `() => number`, size units per pointer pixel. Default 1 (px). A percentage split passes
  `() => 100 / containerWidth`.
- `axis` — `"inline"` or `"block"`; derived from the edge (`top` / `bottom` are block), needed only for `"between"`.
- `invert` — the thing grows toward the start. Default `true` for `start` and `top`.
- `reset` — called by Enter and double click (it should set the default size itself).
- `onStart`, `onEnd(cancelled)` — around a drag; `cancelled` is true after Escape.
- `onStep(dx, dy, e)` — for a bare grip: arrow keys call it with a step in px (16, ×4 with Shift; x mirrored in RTL)
  and make the grip focusable.
- `label` — accessible name, default "Resize" (translated). Name what it resizes: "Sidebar width".
- `line` — `"hover"` (default: line on hover, focus and drag), `"always"` (a faint line at rest too) or `"none"`.
- `grip` — `true` draws a short bar in the middle so the handle is visible at rest; a node draws your own mark.
- `disabled` — no pointer events, not in the Tab order. Live.
- `ref` — called with the element. `class` — extra classes.
- Anything else (`onPointerDown`, `tabindex`, `data-*`) goes to the element. `m:color` changes the line's colour.

## Events

`set(v, done)`, `onStart()`, `onEnd(cancelled)`, `reset()`, `onStep(dx, dy, e)` as above. A click on the handle does
not bubble, so a sortable table header behind it does not sort when you finish a resize.

## Example

```tsx
import { ResizeHandle } from "march/ui";

function Sidebar(props: { children: unknown }) {
  let $width = Number(localStorage.getItem("sidebar-width")) || 260;
  return <aside class="sidebar" style={{ position: "relative", width: `${$width}px` }}>
    {props.children}
    {/* drag the end edge, or focus it and use the arrows; Enter goes back to 260 */}
    <ResizeHandle
      value={$width}
      set={(w, done) => { $width = w; if (done) localStorage.setItem("sidebar-width", String(w)); }}
      min={180}
      max={480}
      reset={() => { $width = 260; }}
      label="Sidebar width"
      grip
    />
  </aside>;
}
```

## Accessibility and keyboard

With `value` + `set` the handle is a focusable `role="separator"` with `aria-orientation`, `aria-valuenow`,
`aria-valuemin` and `aria-valuemax`, and the `label` as its name. Keys: ← → (or ↑ ↓ for a block edge) step,
Shift + arrow and Page Up / Down take big steps, Home / End go to `min` / `max`, Enter resets, Escape cancels a drag.
A grid that manages focus itself can pass `tabindex="-1"`. A bare grip without `onStep` is `aria-hidden` and not
focusable: its owner must offer another way to resize from the keyboard.

## Common mistakes

- Forgetting `position: relative` on the parent: the handle then sticks to some outer element.
- Passing `value={$width.peek()}` or a plain number that never changes: the handle keeps resizing from the old size.
- Saving to storage on every `set` call: save only when `done` is true.
- Giving a corner edge `value` + `set` and expecting it to work: corners are bare grips; resize in your own handler.
- Leaving the default "Resize" label when there are several handles: give each a name that says what it changes.
