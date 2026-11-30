`shake(el, options?)` shakes the words from side to side, the way a field shakes when a value is rejected. Unlike the
other entrances it does not hide the text first: the words are visible the whole time and only wobble.

## When to use

- Drawing attention to a message after a failure ("Wrong password", "Try again"): **shake**.
- A continuous nervous tremble: **jitter** (a loop). A one-off emphasis by growing: **pulse** or **pop**.
- An arrival (text coming from nowhere): use an entrance such as **rise** or **fade** instead.

## How it works

The text is split into words (default `by: "word"`). Each word animates `translateX` through the sequence
0, -8px, 7px, -5px, 4px, -2px, 0, a damped swing that dies out. Defaults: 600 ms, easing `"linear"` (so the keyframes
are evenly spaced) and a 30 ms stagger, so the shake rolls across the sentence; set `stagger: 0` to move all words
together. There is no opacity change. When it ends the plain text returns (`keep` false). The distances are fixed
pixels, not `em`, so they do not scale with the font size.

It takes the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) and returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With reduced motion
it jumps to the end, so the user simply sees the still text. Use `iterations` for several shakes in a row.

## Example

```ts
import { shake } from "march/motion/text";

const error = document.querySelector<HTMLElement>(".form-error")!;

function reject(message: string) {
  error.textContent = message;
  // The whole message moves at once, twice
  shake(error, { stagger: 0, iterations: 2 });
}
```

## Common mistakes

- Using it as the only error signal. Movement is not announced: pair it with real text, `aria-live` or `aria-invalid`.
- Setting `out: true` expecting a gentler shake: it plays the same motion backwards and the words end hidden.
