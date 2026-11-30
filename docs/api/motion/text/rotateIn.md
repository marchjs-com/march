`rotateIn(el, options?)` turns each character into place: it starts half a turn rotated, small and transparent, and
spins up to its normal size and angle with a little overshoot.

## When to use

- A lively, playful entrance for a heading or a short label: **rotateIn**.
- A turn around the vertical axis (3D): **spin**. A fold-down: **flip**. A flat scale entrance: **pop**, **zoomIn**.

## How it works

The text is split into characters. Each animates `transform` from `rotate(-180deg) scale(0.3)` to
`rotate(0deg) scale(1)` and `opacity` 0 to 1. Defaults: 700 ms, easing `"back"` (it overshoots past the end and
returns, so characters swing slightly beyond upright) and a 30 ms stagger. The rotation is around each character's
centre. Only transform and opacity change, so it is smooth. At the end the plain text returns (`keep` false);
`{ out: true }` plays it backwards, ending hidden until `stop()`.

It takes the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) and returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). Reduced motion
jumps to the end state.

## Example

```ts
import { rotateIn } from "march/motion/text";

const label = document.querySelector<HTMLElement>(".label")!;

// Characters arrive from the outside in
rotateIn(label, { from: "edges", stagger: 40 });
```

## Common mistakes

- Using it with `by: "line"`: a whole line rotating half a turn is a large, distracting move. Use characters or words.
- Spaces do not rotate: they stay between the words, so the effect only affects visible glyphs.
