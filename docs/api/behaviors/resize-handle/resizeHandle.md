`resizeHandle(el, options)` turns an element into a draggable, keyboard-operable **separator** that resizes something:
the bar between two panes, the edge of a sidebar, the border of a table column. You tell it how to read the current size
and how to apply a new one; it does the pointer drag, the arrow keys, the limits and the accessibility attributes.

## When to use

- A grip that changes a size (width, height, a percentage split): **resizeHandle()**.
- A ready component for it: the split-pane and table components already use this behavior.
- Dragging an item around: `draggable()`; picking a value inside an area: `track()`.

## How it works

You own the size; the handle only asks for it and reports changes. `value()` returns the current size in any unit and
`set(v, done)` applies a new one (already clamped to `min` / `max`); `done` is `false` during a drag and `true` when a
gesture ends (a keyboard step counts as ended), which is the moment to save it.

On the call it sets `role="separator"`, `aria-orientation` (`"vertical"` for the default `inline` axis, `"horizontal"`
for `block`), `aria-valuemin` / `aria-valuemax` when `min` / `max` are given, `aria-valuenow` (kept current after every
change), and `tabindex="0"` unless the element already has one. While dragging it has the class `is-dragging`.

- **Pointer**: a press starts a drag at once (no threshold). Moving along the inline axis (mirrored in right-to-left)
  or the block axis changes the size by `distance × scale()`; Escape puts the size back as it was at the press.
  The press stops propagation, and so does a click on the handle (so a table header behind it does not sort).
- **Keyboard**: the arrow keys along the axis grow or shrink by `step` (default 16), Shift multiplies to `bigStep`
  (default 4 × step); Page Up / Down move by `bigStep`; Home / End jump to `min` / `max` when set; Enter or a
  double click calls `reset()` when given. The horizontal arrows swap in right-to-left.
- `axis` — `"inline"` (default) or `"block"` (up / down).
- `invert` — set it when the thing grows toward the inline start (a panel on the end edge: dragging toward the middle
  makes it larger).
- `scale()` — size units per pixel (default 1); for percentage splits, return `100 / container width`.
- `onStart()` / `onEnd(cancelled)` — drag lifecycle.

It returns the cleanup that removes its listeners.

## Example

```tsx
import { resizeHandle } from "march/behaviors/resize-handle";

function Sidebar() {
  let $width = 240;
  return <div class="layout" style={`grid-template-columns: ${$width}px 6px 1fr`}>
    <aside>Navigation</aside>
    <span
      class="grip"
      aria-label="Resize sidebar"
      use:resizeHandle={[resizeHandle, {
        value: () => $width,
        set: (w, done) => { $width = w; if (done) localStorage.setItem("sidebar", String(w)); },
        min: 160,
        max: 480,
        reset: () => { $width = 240; },          // Enter or double click
      }]}
    />
    <main>Content</main>
  </div>;
}
```

## Common mistakes

- Reading the size from the DOM inside `value()` while `set` is asynchronous: `value()` must return what the last
  `set` applied.
- Saving on every `set`: use the `done` flag.
- Forgetting an accessible name (`aria-label`): the separator is focusable and needs one.
- Putting an `invert` handle on the wrong side: if dragging toward the content shrinks instead of grows, flip `invert`.
