`pixelate(el, options?)` makes each character sharpen in coarse steps, like a low-resolution image loading: it starts
blurred, high-contrast and slightly enlarged, and snaps to the crisp glyph in five jumps.

## When to use

- A retro, game or "digital" feel for a title or a stat: **pixelate**.
- Other noisy digital entrances: **glitch**, **decode**, **matrix**, **scramble**.
- A smooth focus pull instead of steps: **blurIn**.

## How it works

The text is split into characters. Each one animates `filter` from `blur(8px) contrast(4)` to
`blur(0px) contrast(1)`, `opacity` 0 to 1 and `transform` from `scale(1.4)` to `scale(1)`. The defaults give it the
steppy look: 700 ms, easing `"steps(5, end)"` (the value changes five times instead of smoothly) and a 35 ms stagger.
Because of `filter` it is heavier than transform-only effects (the browser repaints each character), so prefer it for
short text. When it ends, the plain text comes back (`keep` false); `{ out: true }` plays it backwards.

Pass the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`). Giving your own `easing` removes the stepping. It returns a `TextAnimation` (`playback`, `split`,
`finished`, `replay()`, `stop()`). Reduced motion jumps to the end.

## Example

```ts
import { pixelate } from "march/motion/text";

const score = document.querySelector<HTMLElement>(".score")!;

// Resolve from the middle outwards, in a few big steps
pixelate(score, { from: "center", easing: "steps(4, end)", duration: 900 });
```

## Common mistakes

- Using it on long paragraphs: filters on hundreds of parts are slow. Keep it to headings and short values.
- Changing `easing` to `"out"` and still calling it "pixel" steps: the stepping comes only from the default easing.
