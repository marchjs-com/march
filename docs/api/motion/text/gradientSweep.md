`gradientSweep(el, options?)` sweeps a band of colour across the text once: the letters briefly turn into a gradient that runs from one end to the other, then the text returns to its normal colour. It is an eye-catching accent for a heading that has just changed or loaded.

## When to use

- A one-time colourful accent on a title: **gradientSweep**.
- A continuous light band: **shimmer**.
- A marker highlight that stays: **highlight**.

## How it works

- The line parts get a `linear-gradient` background clipped to the text (`background-clip: text`, `color: transparent`). The gradient is your text colour, then a band of `color` (default `var(--m-primary, #6366f1)`) blending into pink (`#ec4899`), then your text colour again, and its `background-position` slides from right to left (mirrored for RTL text). Only the sweeping band is coloured; the rest keeps the text colour that was read when you called it.
- It plays once in 1400 ms per line with `"in-out"` easing and, like an entrance, restores the plain text when it ends (it leaves no mark).
- `color` accepts any CSS colour or variable.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "line"`, `duration: 1400` ms, `stagger: 160` ms, `easing: "in-out"`.

- `el` — the element whose text is animated (an `HTMLElement`). While the animation runs, its child nodes are replaced by the split text; the original nodes are put back when it ends or when you call `stop()`.
- `options` — optional `TextOptions`, all of them optional:
  - `by` — the unit that moves: `"char"` (grapheme clusters, so `İ`, `ğ`, flags and family emoji stay whole), `"word"` or `"line"`. Scripts whose letters join (Arabic, Indic, Mongolian) always fall back to words.
  - `duration` — milliseconds one part takes. `stagger` — milliseconds between the start of one part and the next. `delay` — milliseconds before the first part.
  - `easing` — an easing name (`"out"`, `"expo"`, `"back"`, `"spring"`…), a CSS easing string or a function. `from` — where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"` or `"random"`.
  - `out` — `true` plays it as an exit (backwards, ending hidden). `iterations` — repeat count (`Infinity` loops). `keep` — keep the split parts when it ends. `essential` — keep moving under reduced motion (rarely right for text).
  - `color` — any CSS colour for the band or marker (default described above).

## Returns

A `TextAnimation`: `playback` (the engine playback: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (the `SplitText` with the `parts`), `finished` (a promise that resolves when it ends or is stopped), `replay()` (starts again from the beginning with the same options and returns the new animation) and `stop()` (cancels it and puts the original text back). Calling any text animation on an element that is already animating stops the earlier one first.

## Example

```ts
import { gradientSweep } from "march/motion/text";

const title = document.querySelector("h1") as HTMLElement;

// Sweep a brand-colour band across the heading when the data arrives
gradientSweep(title, { color: "#0ea5e9", duration: 1800 });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the effect jumps to its end state at once.

## Common mistakes

- Calling it on an element whose colour changes while it plays (for example a `:hover` colour): the base colour is read once at the call, so the text may flash the old colour.
- Expecting a permanent gradient text: it restores the plain text; for a static gradient use CSS `background-clip: text`.
