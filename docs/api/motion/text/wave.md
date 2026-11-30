`wave(el, options?)` makes the characters of a text bob up and down one after another, like a ripple running through the
line. Unlike entrance effects it never ends by itself: it is a loop for decoration.

## When to use

- A playful, continuous accent on a short word or logo: **wave**.
- Characters that swell in turn: `pulse`. Words drifting gently: `float`. Hopping characters: `bounce`.
- A one-time entrance: choose an entrance such as `rise` or `pop`.

## How it works

The text is split into characters. Each one animates `transform` from `translateY(0em)` to `translateY(-0.35em)` and
back (`direction: "alternate"`, easing `"in-out"`, `iterations: Infinity`), with the start of each character delayed by
**60 ms** after the previous one, so the motion travels along the line. One cycle of one character takes 500 ms. Only
`transform` changes, so it is cheap.

- Pass `iterations: 3` (or any number) to stop after that many cycles. `duration`, `stagger`, `easing`, `by`, `from`
  (for example `"center"` to ripple outwards) and `delay` apply as for every text animation.
- Loops are paused by the engine's "pause all" and when the element is off screen; with reduced motion the text stays
  still (no loop, no jump).
- A loop is never finished, so the plain text does not come back by itself. Call `stop()` to cancel it and restore the
  original text, for example when the component unmounts.
- Screen readers read the real text once; the moving characters are `aria-hidden`.

## Returns

A `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With the default `Infinity`, `finished` only
resolves after `stop()`.

## Example

```tsx
import { wave } from "march/motion/text";
import { onCleanup } from "march";

function Greeting() {
  let hi!: HTMLElement;
  let anim: ReturnType<typeof wave> | undefined;

  queueMicrotask(() => { anim = wave(hi, { stagger: 80, from: "center" }); });
  onCleanup(() => anim?.stop());

  return <h2 bind:this={hi}>Welcome back</h2>;
}
```

## Common mistakes

- Using it on long paragraphs: a continuous motion on every character is tiring to read; keep it to a word or a logo.
- Forgetting `stop()` on unmount: the loop keeps its timeline running.
- Waiting for `finished` on the default infinite loop: it does not resolve until you stop it.
