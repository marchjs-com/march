`jitter(el, options?)` makes every character tremble nervously by a pixel or two, forever. It suits error states, cold or fear themes, and anything that should feel on edge. The `jitter` exported from `march/motion/text` is this loop; the helper that draws random numbers is internal.

## When to use

- A nervous tremble that never stops: **jitter**.
- A tremble that starts and ends (an entrance): **glitch** or **shake**.
- A smooth ripple: **wave**.
- An element-level loop (spinning or pulsing a whole card): **animate** with `iterations: Infinity`.

## How it works

- Each character plays five keyframes in 400 ms with `steps(1, end)` between them, so it jumps instead of gliding: three of them are random `translate(x, y)` offsets of up to 1.5px in each direction, the others are `translate(0, 0)`. The offsets are drawn once when you call it, so the pattern repeats each cycle, but every character has its own.
- All characters tremble at once (`stagger: 0`). Only `transform` changes, which is cheap.
- It is a loop: `iterations` defaults to `Infinity`, so it runs until you call `stop()` (which puts the plain text back). Give `iterations: 3` for a fixed count. Loops pause off screen and with "pause all".
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 400` ms, `stagger: 0` ms, `easing: "linear"`.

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
import { jitter } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("span") as HTMLElement;
title.textContent = "Connection lost";

// Play it; keep the result to control it later
const anim = jitter(title);
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, loops stay still at their start pose.

## Common mistakes

- Starting a loop on every render without keeping the result: calling it again on the same element replaces the previous run, but keep the returned animation and call `stop()` when the element leaves.
- Using a loop on long paragraphs: every part runs its own animation; use `by: "word"` or a short heading.
- Expecting `finished` to resolve by itself: an infinite loop resolves only when you stop it.
- Leaving it running on a long text: it is a decorative loop and can be tiring to read. Use it on short labels and `stop()` it when the state clears.
