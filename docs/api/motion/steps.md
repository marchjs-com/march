`steps(n, position)` builds an easing that does not glide: the animated value jumps through `n` equal stages, like the
frames of a flip book or the hands of a ticking clock. It returns an `Ease`, the same object the rest of the motion
engine accepts anywhere an easing is expected, and it mirrors the CSS `steps()` timing function exactly.

## When to use

- Sprite sheets and frame-by-frame art: move `background-position` in `n` jumps so each jump shows one frame.
- A typewriter, a ticking counter or a segmented progress bar, where a smooth tween would look wrong.
- A smooth easing is wanted (slide, fade, move): use `ease("out")`, `cubicBezier()` or `springEase()` instead.

## How it works

The stage count `n` splits the 0..1 timeline into `n` equal parts. Where the jump happens inside each part is decided by
`position`, which has the same meaning as in CSS:

- `"end"` (default, same as `"jump-end"`): the value holds the start of each part and jumps at its end. It starts at 0
  and reaches 1 only at the very end.
- `"start"` (same as `"jump-start"`): the value jumps at the start of each part, so the first stage is already above 0.
- `"jump-none"`: no jump at 0 and none at 1; both ends are held, which gives `n - 1` jumps. It needs at least 2 stages (the CSS minimum), so a smaller `n` is raised to 2.
- `"jump-both"`: jumps at both ends, which gives `n + 1` jumps.

The result is a function `ease(t)` that maps progress 0..1 to the stepped value, and its `css` property carries the
matching string (`"steps(4, jump-end)"`). Because a CSS string exists, the animation stays native (it runs on the
compositor via the Web Animations API) whenever the rest of the animation can.

## Parameters

- `n` - the number of stages (the number of equal parts). A whole number, at least 1 (at least 2 with `"jump-none"`). A smaller value is raised to the minimum, and `0` or `NaN` act as 1: nothing divides by zero.
- `position` - one of `"start"`, `"end"`, `"jump-start"`, `"jump-end"`, `"jump-none"`, `"jump-both"`. Default `"end"`.
  `"start"` and `"end"` are shorthands for the two `jump-` forms.

## Returns

An `Ease`: a function from progress (0..1) to the eased progress, with `.css` set to the CSS string.

## Example

```ts
import { animate, steps } from "march/motion";

// An 8-frame sprite sheet, each frame 64px wide: the background jumps one frame at a time.
const sprite = document.querySelector<HTMLElement>(".walker")!;
animate(sprite, { backgroundPositionX: ["0px", "-512px"] }, {
  duration: 800,
  iterations: Infinity,
  easing: steps(8),
});

// Easings can also be given as a string, e.g. in a keyframes definition.
animate(sprite, { opacity: [0, 1] }, { duration: 600, easing: "steps(4, jump-both)" });
```

## Common mistakes

- Using `"jump-none"` with `n = 1`: it needs 2 stages, so `steps(1, "jump-none")` is the same as `steps(2, "jump-none")`.
- Expecting `steps(8)` to land on the last frame only at the end of the animation: with the default `"end"` the last
  stage is shown only at progress 1. For sprite loops with `iterations: Infinity` this is what you want.
- Passing a non-integer `n`; CSS accepts only whole numbers of stages.
