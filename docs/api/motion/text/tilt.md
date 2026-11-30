`tilt(el, options?)` brings the text in word by word: each word starts turned sideways in 3D, like a card standing
edge-on, and swings flat while it fades in. Use it for headlines and short sentences where you want depth without moving
the text far.

## When to use

- A heading or lead sentence that should enter with a 3D feel: **tilt**. For a flatter entrance use `rise` or `fade`.
- The words should come out of the depth instead of from the side: `perspective`.
- Letters, not words, should flip in: `flip` or `rotateIn`.

## How it works

`tilt` splits the element's text into **words** (`by: "word"`), then animates each word from
`perspective(600px) rotateY(70deg)` (or `-70deg`) and opacity 0 to rotation 0 and opacity 1. The words pivot around
their start edge: the left edge in left-to-right text, the right edge in right-to-left text (the angle is mirrored too).
Only `transform` and `opacity` change, so it runs on the compositor.

Defaults: `duration` 800 ms per word, `easing` `"expo"`, `stagger` 90 ms between words. Everything in `TextOptions` is
accepted: `by` (overrides the unit), `duration`, `stagger`, `easing`, `delay`, `from` (`"start"`, `"end"`, `"center"`,
`"edges"`, `"random"`), `out`, `iterations`, `keep`, `essential`.

- The split keeps a hidden copy of the real text for screen readers; the moving parts are `aria-hidden`.
- An entrance puts the plain text back when it ends (`keep: false`). `out: true` plays it backwards as an exit; the
  words stay hidden until you call `stop()`.
- Calling any text animation on the same element again stops the previous one first.
- With reduced motion the animation jumps to its end state, unless you pass `essential: true`.

## Returns

A `TextAnimation`: `playback` (the engine timeline: `pause()`, `seek()`, `reverse()`), `split`, `finished` (a promise
that resolves when it ends or is stopped), `replay()` and `stop()` (cancels and restores the original text).

## Example

```tsx
import { tilt, type TextAnimation } from "march/motion/text";
import { onCleanup } from "march";

function Hero() {
  let title!: HTMLElement;

  // Run once the heading is in the DOM; stop when the component goes away
  let anim: TextAnimation | undefined;
  queueMicrotask(() => { anim = tilt(title, { stagger: 70, from: "start" }); });
  onCleanup(() => anim?.stop());

  return <h1 bind:this={title}>Build faster, ship calmer</h1>;
}
```

## Common mistakes

- Calling it on an element that has no text yet (before it is mounted): there is nothing to split.
- Expecting `by: "char"` to be the default; `tilt` works on words unless you override it.
- Changing the element's text while it plays: call `stop()` first, then set the text and play again.
