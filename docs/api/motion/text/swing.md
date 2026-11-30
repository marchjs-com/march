`swing(el, options?)` lets each character drop in like a sign hanging from a hook: it starts folded up and transparent,
swings down past upright, rocks back and forth with smaller and smaller swings and comes to rest.

## When to use

- A playful, physical arrival for a title, a shop sign or a label: **swing**.
- A single fold-down without the rocking: **flip**. A full turn: **spin**. A spring stretch: **elastic**.
- A subtle arrival: **fade**, **rise**.

## How it works

The text is split into characters and every part gets `transform-origin: 50% 0%`, the top edge, so it pivots like a
hinge. The keyframes use `perspective(400px) rotateX(...)`: -100deg (with opacity 0), then 30deg at 40%, -15deg at
65%, 5deg at 85% and 0deg at the end, with opacity 1 from the second frame on. Defaults: 1000 ms, easing `"linear"`
(the rocking is already in the keyframes) and the usual 30 ms stagger. Only transform and opacity change. At the
end the plain text returns (`keep` false); `{ out: true }` plays it backwards and ends hidden.

Options are the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). It returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). Reduced
motion jumps to the end state.

## Example

```ts
import { swing } from "march/motion/text";

const sign = document.querySelector<HTMLElement>(".shop-sign")!;

// Slow it down and let the swing travel from the right end
swing(sign, { duration: 1400, from: "end" });
```

## Common mistakes

- Setting an `easing` such as `"back"` and expecting a nicer swing: the keyframes already overshoot, so it turns
  jumpy. Leave `linear`.
- Using `by: "line"`: a whole line hinging at its top edge is a very large motion; characters or words read better.
