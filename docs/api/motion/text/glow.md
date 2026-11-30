`glow(el, options?)` makes a soft halo of the text's own colour pulse behind each line, growing and fading again and again. It works well for neon-style headings and attention-drawing labels.

## When to use

- A pulsing halo on a heading: **glow**.
- A flickering neon sign: **neon**.
- A light band sweeping across the text: **shimmer**.
- An element-level loop (spinning or pulsing a whole card): **animate** with `iterations: Infinity`.

## How it works

- Each line animates `text-shadow` from `0px 0px 0px currentColor` to `0px 0px 18px currentColor` and back (the loop alternates, 1400 ms each way, `"in-out"` easing). The glow colour is the text colour (`currentColor`), so it follows your theme.
- It works per **line** (`by: "line"`). `text-shadow` is painted on the main thread, so avoid it on long text.
- It is a loop: `iterations` defaults to `Infinity`, so it runs until you call `stop()` (which puts the plain text back). Give `iterations: 3` for a fixed count. Loops pause off screen and with "pause all".
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "line"`, `duration: 1400` ms, `stagger: 160` ms, `easing: "in-out"`.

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
import { glow } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h2") as HTMLElement;
title.textContent = "Open 24/7";

// Play it; keep the result to control it later
const anim = glow(title, { duration: 1800 });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, loops stay still at their start pose.

## Common mistakes

- Starting a loop on every render without keeping the result: calling it again on the same element replaces the previous run, but keep the returned animation and call `stop()` when the element leaves.
- Using a loop on long paragraphs: every part runs its own animation; use `by: "word"` or a short heading.
- Expecting `finished` to resolve by itself: an infinite loop resolves only when you stop it.
- Using it on dark text on a light background: a shadow in the text colour is barely visible. It reads best with a light text colour on a dark background.
