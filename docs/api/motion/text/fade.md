`fade(el, options?)` fades the characters in one after another, left to right. It is the plainest text entrance: no movement, only opacity.

## When to use

- A quiet entrance that fits any design: **fade**.
- A fade with motion: **rise** or **drop**.
- A random, flickering fade: **dissolve**.
- A whole element or a list of elements moving as one block, not letter by letter: **animate** / **animateList** from `march/motion`.

## How it works

- Each character animates `opacity` from 0 to 1 over 500 ms, starting 30 ms after the previous one. With `by: "word"` or `"line"` the parts get longer default staggers (90 and 160 ms).
- As an exit it is the quiet way to remove text: `fade(el, { out: true })` fades the characters out and, since exits keep the parts, leaves the text invisible until `stop()`.
- It is an entrance: it plays once and, when it ends, the split is removed and the plain text comes back, so the finished page has no extra markup. Pass `{ out: true }` to play it as an exit instead: it runs backwards, ends hidden and leaves the parts in place until you call `stop()`.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 500` ms, `stagger: 30` ms, `easing: "out"`.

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
import { fade } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("p") as HTMLElement;
title.textContent = "Hello, world";

// Play it; keep the result to control it later
const anim = fade(title, { by: "word" });

// Play it as an exit later; the text stays hidden until stop()
// fade(title, { out: true });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the entrance jumps straight to its end state (the text simply appears).

## Common mistakes

- Expecting the markup to stay split after it ends: entrances restore the plain text. Pass `keep: true` only if you need the parts afterwards.
- Changing the element's text while it runs: the split is a snapshot of the text at the call. Start the animation again after the text changes.
- Playing an exit with `out: true` and forgetting `stop()`: the text stays hidden until you stop it.
- Using a very small `stagger` on a long text and still expecting a left-to-right feel: below roughly 10 ms the characters appear almost together.
