`track(el, options)` measures a pointer drag **inside an area** and reports the position as a 0–1 fraction. It is the
building block for controls where the pointer picks a value from a region: a colour square, a slider, a curve handle, a
timeline playhead, a crop frame. Pressing on the area already reports a position, so a click on a slider track jumps the
handle there, and then holding and dragging keeps updating it.

## When to use

- A value chosen by a point in a box or along a line: **track()**.
- Moving or resizing something by how far the pointer travelled (a card, a column): `draggable()` or `pointerDrag()`.
- Keyboard support for the same control: add it yourself with **arrowStep(e)**, which turns arrow keys into steps.

## How it works

`track` listens for `pointerdown` on `el` and returns the cleanup (also run with the current owner). A press starts
`pointerDrag` with a threshold of 0, so there is no waiting: the press itself is the first `onMove`.

The `TrackPoint` given to your callbacks has `x` and `y` (0–1 across and down the area), `px` and `py` (pixels from its
left and top), `dx` and `dy` (pixels moved since the press), the area's `rect` and the pointer `event`. Options:

- `onMove(p)` — required; called on the press and on every move.
- `onStart(p)` — on press, before the first `onMove`; return `false` to ignore this press.
- `onEnd(p, cancelled)` — when the pointer is released, the drag is cancelled, or the press was a plain click.
  `cancelled` is `true` after Escape or a `pointercancel` (put the value back), `false` otherwise.
- `area()` — the element whose box gives the fractions (default `el`). Useful when you listen on a small handle but
  measure on a larger track.
- `clamp` — keep `x` and `y` inside 0–1 (default true) so dragging beyond the edge pins the value to it. Set `false`
  to get values below 0 or above 1.
- `rtl()` — return true to mirror `x` (0 at the right edge) in right-to-left text.
- `buttons` — a bit mask of the mouse buttons that start a drag (default 1, primary only); touch and pen always count.

A press calls `preventDefault()` so text is not selected while dragging. Escape ends the session as the pointer
drag does.

## Example

```tsx
import { track, arrowStep } from "march/behaviors/drag";

function Slider(props: { value: number; onChange: (v: number) => void }) {
  return <div
    class="slider"
    role="slider"
    tabindex="0"
    aria-valuenow={props.value}
    use:track={[track, { onMove: (p) => props.onChange(Math.round(p.x * 100)) }]}
    on:keydown={(e) => {
      const s = arrowStep(e);                          // arrows / Home / End / Page keys
      if (!s) return;
      e.preventDefault();
      props.onChange(s.home ? 0 : s.end ? 100 : Math.min(100, Math.max(0, props.value + s.dx)));
    }}
  />;
}
```

## Common mistakes

- Reading `p.dx` when you want a position: `x` and `y` are positions, `dx` and `dy` distances.
- Expecting `onEnd` only after a drag: it also runs for a plain click.
- Measuring against a tiny element: the fractions come from `area()`'s box, so pass the track, not the thumb.
