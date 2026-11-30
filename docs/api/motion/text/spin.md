`spin(el, options?)` turns each character a full circle around its vertical axis, like a coin spinning into place,
while it fades in. The 3D turn makes each letter briefly show its edge.

## When to use

- A showy entrance for a logo word, a title or a score: **spin**.
- A flat half-turn with scaling: **rotateIn**. A fold-down: **flip**. Characters swinging on a hook: **swing**.
- A calm, flat entrance: **rise**, **fade**.

## How it works

The text is split into characters. Each animates `transform` from `perspective(400px) rotateY(-360deg)` to
`perspective(400px) rotateY(0deg)`; opacity goes `[0, 1, 1]`, which means the character is fully visible by half way
through and is only transparent in the first part. Defaults: 900 ms, easing `"in-out"` and a relatively slow 50 ms
stagger, so the word spins in like a wave. Only transform and opacity change. At the end the plain text returns
(`keep` false); `{ out: true }` plays it backwards, ending hidden until `stop()`.

It accepts the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) and returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With reduced motion
it jumps to the end state.

## Example

```ts
import { spin } from "march/motion/text";

const brand = document.querySelector<HTMLElement>(".brand-word")!;

// All letters spin together, then the text comes back to normal
const a = spin(brand, { stagger: 0, duration: 1100 });
a.finished.then(() => console.log("done"));
```

## Common mistakes

- Using `by: "line"`: a whole line flipping around its axis looks like a card turning, not like letters spinning.
- Short durations with a large stagger: the last letter may still be turning when the first has long stopped.
