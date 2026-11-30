`parallax` is an action that makes an element move at a different speed from the page while you scroll, which gives a
sense of depth: a background picture that trails behind the text, or a floating shape that drifts the other way. You
attach it to one element with `use:parallax={speed}`; it listens to scroll and moves the element with a transform, so
nothing else on the page reflows.

## When to use

- One element with a gentle depth effect, with one number to tune: **parallax**.
- Several layers in one container, each with its own depth: **parallaxLayers**.
- A parallax that follows the mouse or device tilt instead of scroll: `use:hoverParallax` (see the gestures).
- An element that is revealed as it enters: `use:reveal` / `use:inView`.

## How it works

On every `scroll` event (passive) the action measures where the element is relative to the middle of the screen, then
sets `transform: translate3d(0, offset, 0)` where the offset is proportional to that distance: zero when the element's
centre is at the centre of the window, growing as it moves away. The proportion is the `speed`. Updates are batched
into one per frame. It runs once immediately, so the element starts in the right place without scrolling.

- A positive speed moves the element against the scroll direction, so it seems to travel slower than the page (a
  background). A negative speed moves it with the scroll direction, so it seems faster (a foreground).
- With reduced motion the transform is removed and the element stays still.
- Only the vertical position is used. It listens to `scroll` on the window, not to resizes or to scrolling inside a box:
  for those use `parallaxLayers`, which accepts a `source`.

The action returns its cleanup, which removes the listener. The transform it already set stays on the element.

## Parameters

The value of the action: `use:parallax={0.3}`.

- `speed` - a number, default `0.2`. Keep it small, about -0.5 to 0.5: a speed of 0.3 shifts an element 100 px from the
  centre of the screen by 30 px. Any value that is not a number falls back to `0.2`.

## Returns

A cleanup function (called by March when the element is removed).

## Example

```tsx
import { parallax } from "march/motion";

export const Hero = () => <section class="hero" style="overflow:hidden">
  {/* the picture trails the scroll a little: it seems further away */}
  <img src="/media/mountains.jpg" alt="" class="hero-bg" use:parallax={0.3} />
  <h1>Above the clouds</h1>
  {/* a floating badge moves faster than the page: it seems closer */}
  <span class="badge" use:parallax={-0.2}>New</span>
</section>;
```

Outside markup you can call it directly: `parallax(el, 0.3)` returns the cleanup.

## Common mistakes

- Not clipping the container: a moved image reveals a gap at its edge. Give the container `overflow: hidden` and make
  the image taller than it.
- A large speed (above 1 in either direction): the element travels further than the distance it is from the centre. The offset is exactly speed times that distance, so keep it small.
- Putting `transform` of your own on the same element (a centring `translate`): the action overwrites it. Wrap the
  element and put the parallax on the wrapper.
- Expecting it to work with a scrolling inner box: only window scroll is observed.
