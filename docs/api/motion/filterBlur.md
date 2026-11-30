`filterBlur(el, options)` blurs an element and animates the blur away (or in) with an **SVG Gaussian blur**. Unlike the
CSS `filter: blur()` that `animate()` can drive, it can blur along **one axis only**, which gives a motion-blur look:
a title that streaks in from the side and settles sharp. The blur radius is an engine value, so global speed, "pause
all" and reduced motion apply to it like to every other motion.

## When to use

- A directional "whoosh" on entry: `axis: "x"` for a horizontal streak, `"y"` for a vertical one.
- An ordinary blur-in or blur-out: either use this with the default `axis: "both"`, or play the built-in `blurIn`
  preset (`animate(el, "blurIn")`, needs `installPresets()`), which uses the CSS filter and can run on the compositor.
- Ripples and heat haze rather than blur: `displace()`. Blobs that melt together: `goo()`.

## How it works

Each call creates its own filter (`<filter id="m-f-…">` with one `feGaussianBlur`) inside a hidden, zero-size `<svg>`
placed right after the element, then sets the element's inline `filter` to `url(#…)`. An engine value runs from `from`
to `to` and writes the radius into `stdDeviation` on every frame (rounded to 0.01, never negative). With `axis: "x"`
the deviation is `"r 0"`, with `"y"` it is `"0 r"`.

When the playback completes and `to` is `0` (and `keep` is not set) the filter is removed: the hidden `<svg>` is
deleted and the element's previous inline `filter` is restored. If `to` is not 0, or you pass `keep: true`, the filter
stays on the element (use it for "blurred while a dialog is open") and the hidden `<svg>` stays in the DOM until the
element is removed. A cancelled playback always removes the filter and the `<svg>`, whatever `to` and `keep` say.

The element needs a parent, because the filter is inserted next to it.

## Parameters

- `el` (`Element`): the element to blur.
- `options`: every `animate()` timing option (`duration` default 800, `easing` default `"out"`, `delay`, `onComplete`,
  …) plus:
  - `from` (number, default `12`): the starting radius in px.
  - `to` (number, default `0`): the final radius.
  - `axis` (`"x" | "y" | "both"`, default `"both"`): which direction is blurred.
  - `keep` (boolean): keep the filter even when `to` is 0.

## Returns

A `Playback`: pause, seek, reverse or `await` it.

## Example

```tsx
import { filterBlur } from "march/motion";

// A `use:` action: runs when the element is created, the returned function runs when it is removed
function streakIn(el: Element) {
  // Starts 24 px blurred along x only and settles sharp in 700 ms
  const play = filterBlur(el, { from: 24, axis: "x", duration: 700 });
  return () => play.cancel();
}

export function Headline() {
  return <h1 use:streakIn>Ship the thing</h1>;
}
```

## Common mistakes

- Animating to a value other than 0 and expecting cleanup: the filter stays (and so does its `<svg>`).
- Starting it on an element that is not in the DOM yet: there is no parent to host the filter. Run it after mount.
- Combining it with your own `filter` on the same element: the call sets `style.filter` and restores the earlier inline
  value at the end, so a filter you add meanwhile is overwritten.
