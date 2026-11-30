`slideIn(el, options?)` slides each character in from the side while fading it in. Unlike `rise` and `drop`, the
direction follows the writing direction: left to right text enters from the left, right-to-left text (Arabic, Hebrew)
enters from the right, so the motion always feels like reading.

## When to use

- A heading, tagline or label that should arrive along the reading line: **slideIn**.
- Vertical entrances: **rise** (from below), **drop** (from above).
- A leaning, speedy variant: **skewIn**. Whole words tilting in 3D: **tilt**.
- A line that is revealed rather than moved: **wipe**.

## How it works

The element is split into characters (`splitText`; joining scripts such as Arabic fall back to words, so shaping never
breaks). `slideIn` checks `isRtl(el)` once when it starts: the sign is `+1` for LTR and `-1` for RTL. Each character
animates from `translateX(-1.2em)` (mirrored for RTL) to `translateX(0em)` together with `opacity` 0 to 1. Defaults:
600 ms, `"expo"` easing, 30 ms stagger per character. The distance is in `em`, so it scales with the font size. When
the animation ends the plain text returns (`keep` is false for entrances); `{ out: true }` plays it backwards and keeps
the characters hidden until `stop()`.

Options are the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). Reduced motion jumps to the end state. The return value is a `TextAnimation` with `playback`,
`split`, `finished`, `replay()` and `stop()`.

## Example

```ts
import { slideIn } from "march/motion/text";

const tagline = document.querySelector<HTMLElement>(".tagline")!;

// Words instead of characters, entering from the middle outwards
slideIn(tagline, { by: "word", from: "center", stagger: 70 });
```

## Common mistakes

- Setting `dir="rtl"` after the effect started: the direction is read once, at the start.
- Using a very large `stagger` with `by: "char"` on a long paragraph: the last character starts after
  `stagger * count` ms. Use `by: "word"` or `by: "line"` for long text.
- Expecting the parts to stay split: they revert to the plain text at the end unless you pass `keep: true`.
