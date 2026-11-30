`scrollTimeline` makes an animation follow the scroll bar instead of the clock. You describe a normal animation (an
element and its keyframes) and the helper keeps it paused, then sets its position every frame from how far the page has
scrolled. Scroll down 50 % of the track and the animation is at 50 %; scroll back and it plays in reverse. It is how
you build a scroll-told story: a card that grows as it crosses the screen, a heading that fades while you pass it.

## When to use

- An element's look should be a function of scroll position (scrubbed), not play once when it appears:
  **scrollTimeline**.
- Play once when visible: `reveal` or `inView`.
- Layers at different speeds: `parallaxLayers`; a pinned stage with steps: `stickyReveal`; a progress bar:
  `scrollIndicator`.

## How it works

It is built from two engine parts: a paused `Playback` (so keyframes, easing and timelines work as everywhere) and
`onScrollProgress`, which measures `scrollFraction` once per frame and calls `seek(progress * duration)`. Defaults:
duration 1000 and `easing: "linear"` (the duration only scales the scrub; use `linear` unless you want the scroll
position eased), `fill: "both"`, so the element holds the first frame before the passage and the last after it.
`track` defaults to the target element itself when it is an Element: 0 as it enters the viewport at the bottom, 1 as it
leaves at the top. Pass `track: null` for the plain page scroll position, or `range: [0.2, 0.8]` to use only a window
of the passage. A global "pause all" stops the seeking; with reduced motion the engine ends non-essential animations at
once, so the target shows its end state (use `essential: true` in the options for information-bearing effects).

## Parameters

- `target` — an element (or targets the engine accepts) when you pass `frames`; or a ready `Playback` / `timeline` with
  no `frames`, which is paused and scrubbed instead.
- `frames` — keyframes (`[{ opacity: 0 }, { opacity: 1 }]`, an object of arrays, or a registered name).
- `options` — the engine's animate options (minus `autoplay`) plus `source`, `track`, `range`, `axis` as in
  `scrollFraction`.

## Returns

A stop function: stops listening and cancels the animation.

## Example

```tsx
import { scrollTimeline } from "march/motion";

function Statement(props: { text: string }) {
  // as the card crosses the viewport it fades in, scales up, then stays
  const bind = (el: HTMLElement) => scrollTimeline(el, [
    { opacity: 0, transform: "translateY(60px) scale(.94)" },
    { opacity: 1, transform: "none" },
  ], { range: [0, 0.5] });
  return <p class="statement" use:bind>{props.text}</p>;
}
```

## Common mistakes

- Expecting a normal `duration`: the animation never plays by time; the duration only defines the scale of the scrub.
- Using an easing other than `linear` and then wondering why the scroll feels uneven: the easing reshapes progress.
- Forgetting to call the returned stop function when not using `use:`: the listeners stay.
