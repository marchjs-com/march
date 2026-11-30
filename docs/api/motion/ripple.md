`ripple` is an action that adds the "ink ripple" feedback known from Material interfaces: when the element is
pressed, a circle of its text colour grows from the exact point of the press, fades out and disappears. It makes a
click feel acknowledged before anything else on the page has reacted.

## When to use

- Buttons, list rows, menu items and cards that are pressed with a pointer: `use:ripple`.
- A shrink on press instead of an ink wave: `press`. They combine well on one element (`use:ripple use:press`).
- The standard March `Button`: it already has press feedback in its theme; add `ripple` only for custom controls.

## How it works

The action does four things. It sets `overflow: hidden` and `isolation: isolate` on the element so the ink is clipped to
its shape and stays behind the content. On every `pointerdown` (and on Enter or Space, from the centre) it measures the
element, creates a `<span aria-hidden="true">` positioned at the press point and sized so a circle centred there
covers the farthest corner (twice that radius as the diameter), appends it, and animates `scale(0 → 1)` with opacity
`0.22 → 0` over 650 ms. When the animation ends the span removes itself. A static element is made `position: relative`
at the first press so the ink does not attach to an ancestor. With reduced motion, no ink is created. The animation
runs on the motion engine, so global speed and pause apply.

## Options

`use:ripple={{ duration, opacity, center }}` (all optional):

- `duration` — ms, default 650.
- `opacity` — the ink opacity at the start, default 0.22 (it fades to 0).
- `center` — `true` always starts from the centre, which suits icon buttons.

## Returns

A cleanup function that removes the listeners (`use:` calls it).

## Example

```tsx
import { ripple, press } from "march/motion";

function Tile(props: { title: string; onOpen: () => void }) {
  return (
    <button class="tile" on:click={props.onOpen}
      // ink from the press point, plus a small press-down scale
      use:ripple={{ opacity: 0.18 }} use:press>
      {props.title}
    </button>
  );
}
```

## Common mistakes

- Using it on an element that needs overflow visible (a dropdown arrow, a badge sticking out): the element is clipped
  to its box.
- Expecting visible ink on a transparent button with a text colour matching the page: the ink is the element's
  `currentColor`; pick a colour with enough contrast.
- Replacing keyboard focus styling with it: the ink is a pointer and activation cue, not a focus indicator.
