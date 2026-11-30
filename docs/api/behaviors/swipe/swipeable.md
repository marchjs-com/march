`swipeable(el, options)` turns an element into something a finger (or a mouse, or a pen) can drag: it follows the pointer, tells
you how far and how fast it moved, and hands over when the pointer is released. It is the one place where March's "follow
the finger, then settle" gestures are written: the Drawer sheet, pull to refresh, swipe to reply in chat, story navigation. You
write what moves; `swipeable` decides when a drag has started and where it is going.

## When to use

- A sheet, a card, a row or a panel that follows the pointer and then snaps to a place: **swipeable**, with **fling** and
  **nearest** to choose where it lands.
- A drag of an element in two dimensions, with bounds and a ghost: the `drag` / `draggable` actions of `march/motion`.
- A plain tap or long press without any movement: `swipeable` handles those too (`onTap`, `onHold`), so you do not need a
  second listener.

## How it works

You pass the element and a set of callbacks; nothing is rendered or changed on the element except pointer capture. On
`pointerdown` the press is only noted (a press that starts on a button, link, input, select, textarea, label, editable text or
slider inside the element is ignored; `ignore` replaces that selector). When the pointer has moved `threshold` pixels (default
6), the first clear direction decides the axis: `x` or `y`. If `axis` allows only the other one, or `accept` returns `false`, the
press is dropped and the page scrolls normally. Otherwise the gesture is claimed: the pointer is captured, `onStart` runs, and
every move calls `onMove` with `dx`, `dy` (distance since the claim), `di` (distance along the writing direction, mirrored in
right-to-left pages), the locked `axis`, and the velocity `vx`, `vy` in px/ms measured over the last 100 ms.

On release `onEnd(point, cancelled)` runs; `point` carries the release velocity, which is what `fling()` wants. A press that
never became a swipe calls `onTap` (or, when `holdMs` is set, `onHold` after that time and `onRelease` when the press ends).
After a mouse swipe the click that ends it is swallowed so it does not activate the button under the pointer.

It returns a function that removes the listeners. Inside a component the listeners also go away with the owner, so calling it is
only needed to stop early. Options: `axis`, `threshold`, `ignore`, `onPress` (return `false` to skip), `accept`, `onStart`,
`onMove`, `onEnd`, `onTap`, `holdMs`, `onHold`, `onRelease`, `button` (mouse button, default 0), `disabled` (a getter).

## Example

```tsx
import { swipeable, fling, nearest, rubberBand } from "march/behaviors/swipe";

export function Sheet() {
  let $y = 400; // the sheet's offset from the top, in px
  let start = 0;
  const stops = [0, 200, 400] as const;
  return (
    <div
      class="sheet"
      style={{ transform: `translateY(${$y}px)` }}
      use:swipeable={[swipeable, {
        axis: "y",
        onStart: () => { start = $y; },
        onMove: (p) => {
          const target = start + p.dy;
          // past the top the sheet resists instead of leaving the screen
          $y = target < 0 ? -rubberBand(-target) : target;
        },
        // where the sheet would rest if released now, then the closest stop
        onEnd: (p) => { $y = nearest(stops, fling($y, p.vy)); },
      }]}
    >
      …
    </div>
  );
}
```

`onStart` remembers where the sheet was, because `dy` counts from the moment the gesture was claimed.

## Common mistakes

- Setting `touch-action: none` globally to make swipes work: set it only on the element's axis (`pan-y` when swiping on x), or
  the page cannot scroll.
- Calling `preventDefault` in your own `onMove`: the behaviour already does it once the gesture is claimed.
- Reading `dx` as the total movement after a second gesture: it is reset when each gesture is claimed.
