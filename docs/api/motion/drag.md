`drag` is an action (`use:drag`) that makes an element draggable with the pointer or the keyboard. While the person drags,
the element follows with a `transform: translate3d(x, y, 0)`, so layout is not touched and the move is cheap. It
can be constrained to an axis or to a box, and it can spring back to where it started when released. Dragged elements are
lifted above everything else automatically.

## When to use

- A movable card, a bottom-sheet handle, a slider thumb you draw yourself, a "swipe to dismiss" row: **drag**.
- Drag and drop with drop targets, sorting, or data transfer: the behaviours in the `march/behaviors` family (`pointerDrag`,
  `draggable`); `drag` only moves one element.
- Detecting a flick without moving the element: `swipe` from the same module.

## How it works

`drag(el, options)` is an action: `<div use:drag={{ axis: "x" }} />`. March runs it when the element is created and runs the returned
cleanup when it is removed.

- **Pointer**: on `pointerdown` the pointer is captured, the element gets the class `is-dragging`, and `onStart({ x, y })` is called.
  Each `pointermove` updates the offset (clamped to `bounds`) and calls `onMove({ x, y, dx, dy })`. On release `onEnd({ x, y, vx, vy })` is
  called with the offset and the velocity in pixels per millisecond.
- **Keyboard**: when the element has focus, the arrow keys move it by 10 px (50 px with Shift) and call `onMove`. A plain element joins the tab
  order for you (`tabindex="0"` is added, and removed again when the action ends); give it a role and a label that say what it is.
- **Lift**: while dragging, and until a spring-back ends, the element gets `m-dragging` and the ancestors that create a stacking
  context get `m-drag-lift`; they rise to `--m-z-drag`, so the dragged element is above sibling cards, sticky bars and dialogs.
  An ancestor with `overflow: hidden` still clips it, so give the area room.
- `touch-action` is set for you (`pan-y` for horizontal drags, `pan-x` for vertical, `none` otherwise) so the page can still scroll along the free axis.
- The offset is relative to where the element is in the layout, not the page; `bounds` are in pixels of that offset.

## Options

- `axis`: `"x"`, `"y"` or `"both"` (default, when omitted).
- `bounds`: `{ left, right, top, bottom }` limits of the offset in px (`-Infinity` / `Infinity` when a side is missing).
- `onStart`, `onMove`, `onEnd`: callbacks as above.
- `snapBack`: when true, the element animates back to the origin on release (300 ms, `"easeOutBack"`).

## Example

```tsx
import { drag } from "march/motion";

function Dismissable(props: { onDismiss: () => void }) {
  return (
    <div
      role="group"
      aria-label="Notification, drag sideways or use arrow keys to dismiss"
      use:drag={{
        axis: "x",
        snapBack: true,
        // Close it when it is released far enough or fast enough
        onEnd: ({ x, vx }) => { if (Math.abs(x) > 120 || Math.abs(vx) > 0.8) props.onDismiss(); },
      }}
    >
      Message sent
    </div>
  );
}
```

## Common mistakes

- No role and label: keyboard users can focus and move it, but nothing says what it is.
- Putting `overflow: hidden` on an ancestor and wondering why the element is clipped while dragging.
- Writing your own `transform` on the same element: the gesture owns the inline `transform`; wrap the content in a child instead.
- Expecting `bounds` to be page coordinates; they limit the offset from the starting position.
