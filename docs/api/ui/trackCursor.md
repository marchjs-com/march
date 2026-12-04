`trackCursor(area, options)` turns your own pointer over an element into a stream of positions you can send to other
people, the way `LiveCursors` expects them: at most one every `throttle` milliseconds, always ending with the latest
position, and `null` when the pointer leaves the area. It also reports presses, for click ripples on the other side.

## When to use

- You draw remote cursors with **LiveCursors** and need to send yours: use its `onLocalMove` / `onLocalClick` props, which
  call this for you, or call it yourself when the area is not the LiveCursors container.
- You only need the pointer position locally (a tooltip, a hover effect): plain pointer events are simpler.

## How it works

It listens to `pointermove`, `pointerleave` and `pointerdown` on `area`. Each position is measured against the area's box:
with `units: "ratio"` (default) x and y are fractions from 0 to 1, so people with different screen sizes point at the same
spot; with `"px"` they are pixels from the top left. Moves are throttled: the first one goes out at once, the next waits
until `throttle` ms have passed, and the last position is never lost. Leaving sends `null` at once.

## Parameters

- `area` — the element whose box the pointer is measured in.
- `options.onMove(pos | null)` — receives the positions.
- `options.onClick(pos)` — a press in the area (optional).
- `options.throttle` — ms between positions (default 50: 20 per second).
- `options.units` — `"ratio"` (default) or `"px"`.

## Returns

A `stop()` function that removes the listeners. It also runs by itself when the component that called it is removed.

## Example

```tsx
import { trackCursor } from "march/ui";

const stop = trackCursor(boardEl, {
  onMove: (pos) => room.send({ type: "cursor", pos }),
  onClick: (pos) => room.send({ type: "click", pos }),
  throttle: 40,
});
```

## Common mistakes

- Sending px positions to people with other window sizes: keep the ratio units.
- Forgetting the `null`: the other side should hide your cursor when you leave; send it on as it comes.
