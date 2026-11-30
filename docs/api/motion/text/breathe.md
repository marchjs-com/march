`breathe(el, options?)` makes the letter spacing of each line slowly widen and tighten while the text fades a little, like a calm breath. It is a quiet loop for a subtitle, an idle state or a meditation-style label.

## When to use

- A slow, calm loop on a subtitle: **breathe**.
- Size pulsing letter by letter: **pulse**.
- A soft light halo instead of spacing: **glow**.
- An element-level loop (spinning or pulsing a whole card): **animate** with `iterations: Infinity`.

## How it works

- It works per **line** (`by: "line"`): each line animates `letter-spacing` from `0em` to `0.18em` and `opacity` from 1 to 0.75, and back (the loop alternates). One line is one part, so there is one animation per visual line.
- `letter-spacing` changes the text width, so the layout reflows each frame. Place it where a changing width does not push other content around (centered text, or a box with a fixed width).
- It is a loop: `iterations` defaults to `Infinity`, so it runs until you call `stop()` (which puts the plain text back). Give `iterations: 3` for a fixed count. Loops pause off screen and with "pause all".
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "line"`, `duration: 1800` ms, `stagger: 160` ms, `easing: "out"`.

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
import { breathe } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("p") as HTMLElement;
title.textContent = "Take a deep breath";

// Play it; keep the result to control it later
const anim = breathe(title, { duration: 2400 });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, loops stay still at their start pose.

## Common mistakes

- Starting a loop on every render without keeping the result: calling it again on the same element replaces the previous run, but keep the returned animation and call `stop()` when the element leaves.
- Using a loop on long paragraphs: every part runs its own animation; use `by: "word"` or a short heading.
- Expecting `finished` to resolve by itself: an infinite loop resolves only when you stop it.
- Putting it in a flex row without a fixed width: the width change makes neighbours shift on every frame.
