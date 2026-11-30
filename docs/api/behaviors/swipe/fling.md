`fling(pos, v, ms?, cap?)` answers "where would this thing come to rest if the user let go now?". Given the current position
and the speed of the finger at release, it projects a short distance ahead, so a quick flick lands further than a slow drag
that stops at the same place. It is a pure function of numbers.

## When to use

- Choosing where a sheet, carousel page or slider settles when the pointer is released: **fling** to project, then
  **nearest** to snap to the closest stop.
- Any "inertia without animation" decision. The motion itself is yours: animate to the result with `animate` or a spring.

## Parameters and returns

- `pos`: the current position in px (or any unit consistent with `v` times milliseconds).
- `v`: the velocity at release in px per millisecond. `swipeable` gives it as `vx` / `vy` on the point passed to `onEnd`;
  positive is right or down.
- `ms` (default 160): how far ahead to look, in milliseconds. A bigger value makes flicks throw further.
- `cap` (default 2): the largest speed counted, in px/ms. A faster flick is treated as this speed so one wild swipe cannot skip
  every stop.

It returns `pos + clamp(v, -cap, cap) * ms`. With the defaults, a release at speed 1 px/ms moves the projected rest point by 160
px, and the largest possible push is 320 px, in either direction.

## Example

```ts
import { fling, nearest } from "march/behaviors/swipe";

const pages = [0, -320, -640]; // x offsets of three carousel pages

// in swipeable's onEnd
function onEnd(p: { vx: number }, currentX: number) {
  const target = nearest(pages, fling(currentX, p.vx)); // a flick to the left goes one page further
  return target;
}

fling(100, 0);    // 100: no speed, no projection
fling(100, 1);    // 260
fling(100, -5);   // -220: speed capped at -2
```

## Common mistakes

- Passing speed in px/s: the unit is px per millisecond.
- Forgetting that the result can lie beyond the first and last stop; `nearest` then picks the end stop, which is the usual
  wanted behaviour.
