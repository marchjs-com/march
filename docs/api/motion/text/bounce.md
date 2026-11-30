`bounce(el, options?)` makes the characters of a text hop one after another like a ball: each letter squashes, jumps, lands and squashes again, forever. It is a playful loop for a logo, a loading label or a mascot heading.

## When to use

- A playful, high-energy loop on a short text: **bounce**.
- A smooth ripple: **wave**.
- A single drop-in entrance that ends: **bounceIn**.
- An element-level loop (spinning or pulsing a whole card): **animate** with `iterations: Infinity`.

## How it works

- Every character runs one 1200 ms cycle with five frames: rest, a jump of `0.6em` upward with a slight stretch (`scale(0.95, 1.05)`), a landing with a squash (`scale(1.1, 0.9)`), then rest again. The cycle has its own easing per segment, so the animation's overall `easing` is `"linear"`.
- Characters start 70 ms after each other, so a hop travels along the text like a wave. The movement is in `em`, so it scales with the font size.
- Unlike **wave** (a smooth up and down), **bounce** has a rest period inside each cycle and a squash on landing.
- It is a loop: `iterations` defaults to `Infinity`, so it runs until you call `stop()` (which puts the plain text back). Give `iterations: 3` for a fixed count. Loops pause off screen and with "pause all".
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 1200` ms, `stagger: 70` ms, `easing: "linear"`.

- `el` — the element whose text is animated (an `HTMLElement`). While the animation runs, its child nodes are replaced by the split text; the original nodes are put back when it ends or when you call `stop()`.
- `options` — optional `TextOptions`, all of them optional:
  - `by` — the unit that moves: `"char"` (grapheme clusters, so `İ`, `ğ`, flags and family emoji stay whole), `"word"` or `"line"`. Scripts whose letters join (Arabic, Indic, Mongolian) always fall back to words.
  - `duration` — milliseconds one part takes. `stagger` — milliseconds between the start of one part and the next. `delay` — milliseconds before the first part.
  - `easing` — an easing name (`"out"`, `"expo"`, `"back"`, `"spring"`…), a CSS easing string or a function. `from` — where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"` or `"random"`.
  - `out` — `true` plays it as an exit (backwards, ending hidden). `iterations` — repeat count (`Infinity` loops). `keep` — keep the split parts when it ends. `essential` — keep moving under reduced motion (rarely right for text).

## Returns

A `TextAnimation`: `playback` (the engine playback: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (the `SplitText` with the `parts`), `finished` (a promise that resolves when it ends or is stopped), `replay()` (starts again from the beginning with the same options and returns the new animation) and `stop()` (cancels it and puts the original text back). Calling any text animation on an element that is already animating stops the earlier one first.

## Example

```ts
import { bounce } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("span") as HTMLElement;
title.textContent = "Loading";

// Play it; keep the result to control it later
const anim = bounce(title, { stagger: 90 });

// Stop the loop when the element is no longer needed (puts the plain text back)
// anim.stop();
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, loops stay still at their start pose.

## Common mistakes

- Starting a loop on every render without keeping the result: calling it again on the same element replaces the previous run, but keep the returned animation and call `stop()` when the element leaves.
- Using a loop on long paragraphs: every part runs its own animation; use `by: "word"` or a short heading.
- Expecting `finished` to resolve by itself: an infinite loop resolves only when you stop it.
- Changing `easing` to something smooth: the per-segment easing is built into the frames; a different overall `easing` bends the whole cycle and the landing is lost.
