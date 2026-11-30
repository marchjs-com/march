`scrollIndicator` turns an element into a reading-progress bar. As the page (or a scrolling panel) is scrolled, the
element grows from empty to full: `scaleX(0)` at the top to `scaleX(1)` at the bottom. It animates only `transform`, so
it stays smooth, and it takes the text direction into account.

## When to use

- A thin bar fixed to the top of an article page that shows how far the reader has scrolled: **scrollIndicator**.
- A progress bar inside a scrolling panel (a dialog body, a docs pane): pass that panel as `source`.
- The progress as a number you draw yourself: `scrollProgress` (signal) or `scrollFraction`.
- Other effects that follow scroll: `scrollTimeline`.

## How it works

The helper sets the element's `transform-origin` (the left edge, or the right edge when the nearest `[dir]`, else the
document, says `rtl`; the top edge for a vertical bar) and creates a paused 1000 ms linear animation between
`scaleX(0)` and `scaleX(1)` (`scaleY` when `vertical`). Whenever the scroll or the window size changes it measures
progress, once per frame, and seeks the animation to it. The animation is marked **essential**: a progress indicator
carries information, so it keeps working with reduced motion on. Global pause stops it like any engine animation.

Style the bar yourself (position, height, colour); only the scale is controlled.

## Parameters

- `el` — the bar element.
- `options` — an `IndicatorOptions`:
  - `vertical` — `true` for a bar that grows downward (`scaleY`).
  - `source` — the scrolling element; default is the page.
  - `track` — measure the passage of an element through the viewport instead of the scroll position; default none.
  - `range` — `[start, end]` fractions of the progress, default `[0, 1]`.
  - `axis` — `"y"` (default) or `"x"` scrolling.

## Returns

A stop function that removes the listeners and cancels the animation. Call it when the bar goes away (or let the
`use:` machinery do it, if you wrap it as an action).

## Example

```tsx
import { scrollIndicator } from "march/motion";

function ReadingBar() {
  // an action: the cleanup it returns runs when the element is removed
  const bar = (el: HTMLElement) => scrollIndicator(el);
  // fixed to the top, full width; scaleX is driven by the scroll
  return (
    <div class="reading-bar" aria-hidden="true" use:bar
      style={{ position: "fixed", insetBlockStart: "0", insetInline: "0", height: "3px", background: "var(--m-brand-blue)" }} />
  );
}
```

## Common mistakes

- Giving the bar its own `transform` or a CSS transition on it: the scale is written by the animation; extra transforms
  fight it.
- Forgetting a width: a bar with no size shows nothing; it is the scale of whatever box you styled.
- Using it on a page that does not scroll: progress stays at 0.
