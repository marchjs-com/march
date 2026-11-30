`pop(el, options?)` makes each character burst into place: it grows from nothing, overshoots to 130% of its size and
settles at 100%, fading in on the way. It gives a playful, energetic arrival for short text.

## When to use

- Short, punchy text: a score, a badge label, a "New!" tag, a button caption: **pop**.
- A softer arrival without overshoot: **fade** or **rise**. A larger-to-normal shrink: **zoomIn**.
- A springier, stretchier feel: **elastic**. Falling letters: **bounceIn**.

## How it works

The text is split into characters (`splitText`, accessible and grapheme-safe) and every character plays three
keyframes on the motion engine: `scale(0)` with `opacity: 0`, then `scale(1.3)` at 60% of the duration, then
`scale(1)`. Defaults: 500 ms, the shared default easing `"out"` and a 30 ms stagger between characters. Only
transform and opacity change, so it stays smooth. Characters scale from their centre (`transform-origin` is not
changed). When it ends the plain text is restored (`keep` false); `{ out: true }` plays it backwards, ends hidden and
leaves the parts in place until `stop()`.

It accepts the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`) and returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With
reduced motion it jumps to the end state.

## Example

```ts
import { pop } from "march/motion/text";

const badge = document.querySelector<HTMLElement>(".badge")!;

// Pop the characters in from the middle outwards, slightly slower
pop(badge, { from: "center", duration: 650 });
```

## Common mistakes

- Using it on long paragraphs: every character scales, which is busy to read. Prefer `by: "word"`.
- Passing `easing: "back"` or `"elastic"` and expecting a clean result: the keyframes already contain the overshoot,
  so extra bounce doubles up. Keep the default easing.
- Calling it again before it ends: the running animation is stopped and restarted from the beginning.
