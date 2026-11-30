`stickyReveal(section, options)` turns one tall section into a scroll-driven story. The section contains a "stage" that
sticks to the top of the screen, and inside the stage several steps that come in one after another while the visitor
scrolls through the section: the first step is visible at once, then it fades up and out as the next one fades up and
in. Product tours, feature walkthroughs and "how it works" pages use this pattern. It returns a function that stops it,
so it also works directly as a `use:` action.

## When to use

- Several pieces of content that should replace each other while the page scrolls and the stage stays on screen:
  `stickyReveal`.
- One element that should animate along with the scroll (a fade, a move, a progress-like effect): `scrollTimeline`.
- Layers that move at different speeds for depth: `parallaxLayers`.
- Things that simply appear once when they come into view: the `m:reveal` common prop or `Reveal`, not this.

## How it works

You provide the structure and the sticky positioning; the function provides the timing.

1. The `section` is tall (for example `height: 400vh`): that height is the scroll distance of the story.
2. A child "stage" is `position: sticky; top: 0` with the height of the screen, so it stays put while the section
   scrolls by.
3. The steps (`[data-step]` by default, or your selector in `steps`) sit stacked on top of each other inside the stage,
   for example in a one-cell grid.

The scroll progress of the section runs from 0 (its top reaches the top of the scrollport) to 1 (its bottom reaches the
bottom of the scrollport). That range is split into one equal segment per step. A paused engine timeline is moved to the
matching point on every frame: the first step is shown at progress 0, each following step fades in (opacity 0 to 1,
rising 24px from below, with a small scale) around the start of its segment, and each step except the last fades out
upward around the end of its own. The last step stays. The same speed, pause-all and slow-motion settings that affect
every other animation apply.

With reduced motion the steps do not slide or fade gradually: the visible step simply switches in the middle of its
segment, with no movement.

The function also writes the progress as the CSS custom property `--m-scroll` (0 to 1, four decimals) on the section on
every frame, so your own CSS can react (a progress line, a background colour change) without extra JavaScript.

## Parameters

- `section` - the tall section element (an `HTMLElement`).
- `options.steps` - a selector for the step elements inside the section. Default `"[data-step]"`. With no matches the
  section is treated as having one step.
- `options.source` - the scrolling element when it is not the page, for example a panel with `overflow: auto`. Default:
  the page.
- `options.track` - the element whose passage drives the steps, when it is not the section itself (default: the
  section).
- `options.range` - `[start, end]`: the part of the passage that is used, remapped so `start` is 0 and `end` is 1.
  Default `[0, 1]`.
- `options.axis` - `"y"` (default), or `"x"` for a horizontal story (a wide section in a sideways scroller).
- `options.onStep` - called with the index of the active step (0-based) whenever it changes, for example to highlight a
  matching item in a side menu.

## Returns

A stop function. Call it to remove the listeners and cancel the animation. Used as `use:stickyReveal={options}` the
cleanup runs for you when the element is removed.

## Example

```tsx
import { stickyReveal } from "march/motion";

function Tour() {
  let $step = 0;
  // The steps are looked up when the action runs, after the element's children exist.
  return <section use:stickyReveal={{ steps: ".tour-step", onStep: (i: number) => { $step = i; } }} style="height: 400vh">
    {/* The stage sticks to the top; the steps are stacked in one grid cell. */}
    <div style="position: sticky; top: 0; height: 100vh; display: grid; place-items: center">
      <h3 class="tour-step" style="grid-area: 1 / 1">1. Write your page</h3>
      <h3 class="tour-step" style="grid-area: 1 / 1">2. Preview it live</h3>
      <h3 class="tour-step" style="grid-area: 1 / 1">3. Publish</h3>
      <p>Step {$step + 1} of 3</p>
    </div>
  </section>;
}
```

## Common mistakes

- Forgetting the section height or `position: sticky` on the stage: without them there is nothing to scroll through and
  the steps never change.
- Not stacking the steps: they must overlap in the stage, otherwise the page shows them one under the other.
- Putting `overflow: hidden` on an ancestor of the stage; `position: sticky` stops working inside such a parent.
- Calling it before the steps are in the DOM: they are collected once, when you call it. If the content arrives later,
  call it again (after stopping the first one).
