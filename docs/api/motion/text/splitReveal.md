`splitReveal(el, options?)` makes the characters arrive from two directions at once: every other character rises from
below and the ones in between drop from above, and they meet on the baseline. It looks like a zip closing.

## When to use

- A headline that should "zip" together with a lively but orderly motion: **splitReveal**.
- One direction only: **rise** (from below) or **drop** (from above).
- Characters scattering and assembling randomly: **implode**.

## How it works

The text is split into characters. For the part with index `i`, the start is `translateY(110%)` when `i` is even
(below) and `translateY(-110%)` when it is odd (above), ending at `translateY(0%)`, with `opacity` 0 to 1. The offset
is a percentage of the character's own height. Defaults: 700 ms, easing `"expo"` and a short 20 ms stagger, so the
word closes quickly. Only transform and opacity change. At the end the plain text returns (`keep` false);
`{ out: true }` plays it backwards, and the characters leave in opposite directions.

It takes the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) and returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With
`by: "word"` the words alternate instead of the characters. Reduced motion jumps to the end.

## Example

```ts
import { splitReveal } from "march/motion/text";

const heading = document.querySelector<HTMLElement>(".section-title")!;

// Zip from the centre outwards, then exit later
const a = splitReveal(heading, { from: "center" });
setTimeout(() => splitReveal(heading, { from: "center", out: true }), 4000);
```

## Common mistakes

- Expecting a mask: nothing clips the characters, so on tight line heights they can overlap neighbouring lines while
  travelling. Add vertical space, or use `maskReveal`.
- Relying on the odd/even order after changing `from`: the alternation follows character index, not the stagger order.
