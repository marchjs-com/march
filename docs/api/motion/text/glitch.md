`glitch(el, options?)` plays a digital glitch: every character jumps around a few pixels and splits into a magenta and a cyan colour channel for a moment before it snaps back to normal. It fits cyberpunk, error and retro-tech designs.

## When to use

- A short, jittery glitch entrance: **glitch**.
- A tremble that keeps going: **jitter** (loop).
- Random binary flicker that resolves to text: **decode**.
- A whole element or a list of elements moving as one block, not letter by letter: **animate** / **animateList** from `march/motion`.

## How it works

- Each character plays six keyframes with `steps(1, end)` between them (so it jumps instead of gliding): random `translate` offsets of up to 6px horizontally and 3px vertically, and a `text-shadow` with a pink (`rgb(255 0 128)`) copy on one side and a cyan (`rgb(0 220 255)`) copy on the other, whose offset changes at each step. It ends at rest.
- The characters start in random order (`from: "random"`), 15 ms apart. The offsets are random and drawn when you call it, so every run differs.
- It animates `transform` and `text-shadow`; shadows are painted on the main thread, so use it on headings, not on long text.
- It is an entrance: it plays once and, when it ends, the split is removed and the plain text comes back, so the finished page has no extra markup. Pass `{ out: true }` to play it as an exit instead: it runs backwards, ends hidden and leaves the parts in place until you call `stop()`.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 650` ms, `stagger: 15` ms, `easing: "linear"`, `from: "random"`.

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
import { glitch } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "SYSTEM ERROR";

// Play it; keep the result to control it later
const anim = glitch(title, { duration: 900 });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the entrance jumps straight to its end state (the text simply appears).

## Common mistakes

- Expecting the markup to stay split after it ends: entrances restore the plain text. Pass `keep: true` only if you need the parts afterwards.
- Changing the element's text while it runs: the split is a snapshot of the text at the call. Start the animation again after the text changes.
- Playing an exit with `out: true` and forgetting `stop()`: the text stays hidden until you stop it.
- Running it on body text: the pink and cyan shadows reduce legibility. Keep it to a heading and play it once.
