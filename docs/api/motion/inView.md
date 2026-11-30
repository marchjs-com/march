`inView` is a `use:` action that reacts when an element **scrolls into the viewport**. By default it adds the class
`is-visible` once, the first time the element is seen, and stops watching. You style the entrance in CSS (`.card` is
transparent, `.card.is-visible` is not), or pass `enter` / `leave` callbacks to do something in code. It uses an
`IntersectionObserver`, so it costs nothing while the element is off screen.

## When to use

- "Reveal on scroll": fade and slide sections in when they come into view.
- Starting something only when it is seen: a counter, a video, a chart's animation.
- A ready-made fade-and-slide entrance: `use:reveal`, which is `inView` plus an animation.
- A continuous effect tied to scroll position: `scrollProgress()` or `parallax`.

## How it works

On creation it observes the element. The element counts as visible when at least `threshold` of it is inside the
viewport, where the viewport's bottom edge is moved up by `rootMargin` (default `"0px 0px -10% 0px"`: it must be 10%
above the bottom edge, so it does not fire the moment the first pixel peeks in).

- When it becomes visible: the class is added and `enter(el)` is called.
- With `once` (the default, anything but `false`) the observer is then disconnected: it fires one time.
- With `once: false` it keeps watching; when the element leaves the viewport the class is removed and `leave(el)` is
  called, so the effect replays each time.
- No `IntersectionObserver` (very old environments, some test DOMs, server rendering): it behaves as if the element
  were visible straight away.

It returns a cleanup function that disconnects the observer, which the compiler calls when the element is removed.

## Options

Pass them as the action value: `use:inView={{ once: false }}`. Everything is optional.

- `once` (boolean, default true): stop after the first time.
- `threshold` (0..1, default `0.15`): the fraction of the element that must be visible.
- `rootMargin` (CSS margin string, default `"0px 0px -10% 0px"`).
- `className` (default `"is-visible"`): the class to add.
- `enter(el)` / `leave(el)`: callbacks.

## Example

```tsx
import { inView } from "march/motion";

export function Features() {
  return (
    <section>
      {/* Adds .is-visible once; the CSS below does the animation */}
      <article class="card" use:inView>Fast</article>
      {/* Replays every time it enters or leaves, and tells the app */}
      <article class="card" use:inView={{ once: false, threshold: 0.5, enter: () => console.log("seen") }}>Small</article>
    </section>
  );
}
/* CSS:
.card { opacity: 0; transform: translateY(16px); transition: opacity .4s, transform .4s; }
.card.is-visible { opacity: 1; transform: none; }
*/
```

## Common mistakes

- Hiding content with CSS and relying on `inView` for people without JavaScript or without `IntersectionObserver`
  support: add the hidden style only where scripting is available.
- Tall elements with a high `threshold`: a section taller than the viewport can never be 50% visible; use a small
  threshold.
- Expecting `leave` to be called with the default `once`: it only runs with `once: false`.
