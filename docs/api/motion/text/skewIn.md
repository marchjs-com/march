`skewIn(el, options?)` slides each character in from the inline start while leaning forward, then straightens it. The slant
gives a quick, sporty feeling, like italic text braking into place. The direction follows the writing direction.

## When to use

- Fast, energetic headlines (sports, launches, promos): **skewIn**.
- A plain slide without the lean: **slideIn**. Words turning in 3D: **tilt**.
- A calm arrival: **rise**, **fade**.

## How it works

The text is split into characters. `skewIn` reads `isRtl(el)` once at the start (sign `+1` for LTR, `-1` for RTL).
Each character animates `transform` from `translateX(-1em) skewX(-40deg)` to `translateX(0em) skewX(0deg)` (the signs
flip for RTL) and `opacity` 0 to 1. Like `slideIn`, LTR characters come in from the left and RTL characters from the
right, leaning as they slide. Defaults: 600 ms, easing `"expo"`, 30 ms stagger. At the end the plain text returns
(`keep` false); `{ out: true }` plays it backwards and ends hidden.

Options are the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). It returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). Reduced
motion jumps to the end.

## Example

```ts
import { skewIn } from "march/motion/text";

const headline = document.querySelector<HTMLElement>(".sale-headline")!;

// Run by words so the lean reads as one gesture per word
skewIn(headline, { by: "word", stagger: 80 });
```

## Common mistakes

- Expecting a fixed physical side: it enters from the inline start, so in RTL text it comes from the right.
- Combining it with a custom `transform` on the same element's parts: the effect owns their `transform` while it plays.
