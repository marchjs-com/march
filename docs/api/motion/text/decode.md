`decode(el, options?)` shows the text as flickering binary digits that resolve into the real characters in random order, like a message being decrypted. It is a technical, hacker-style entrance for headings, status lines and terminals.

## When to use

- A "decrypting" entrance: **decode**.
- Letters spinning through the alphabet, one after another: **scramble**.
- Green falling glyphs: **matrix**.

## How it works

- Every character is hidden at first. In a random order each one starts showing random glyphs from `chars` (default `"01"`), which change about every 50 ms, and a little later settles on its real character. Each character begins flickering about 35% of the timeline before it settles.
- Each character's width is measured once and pinned, so the line does not change width while the glyphs change (the text must be laid out when you call it, not `display: none`).
- `duration` (default 1600 ms) is for the whole text, not per character, and `from` decides the resolve order (`"random"` by default).
- The accessible copy has the real text from the first frame.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 1600` ms, `stagger: 0` ms, `easing: "linear"`, `from: "random"`.

- `el` — the element whose text is animated (an `HTMLElement`). While the animation runs, its child nodes are replaced by the split text; the original nodes are put back when it ends or when you call `stop()`.
- `options` — optional `TextOptions`, all of them optional:
  - `by` — the unit that moves: `"char"` (grapheme clusters, so `İ`, `ğ`, flags and family emoji stay whole), `"word"` or `"line"`. Scripts whose letters join (Arabic, Indic, Mongolian) always fall back to words.
  - `duration` — milliseconds one part takes. `stagger` — milliseconds between the start of one part and the next. `delay` — milliseconds before the first part.
  - `easing` — an easing name (`"out"`, `"expo"`, `"back"`, `"spring"`…), a CSS easing string or a function. `from` — where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"` or `"random"`.
  - `out` — `true` plays it as an exit (backwards, ending hidden). `iterations` — repeat count (`Infinity` loops). `keep` — keep the split parts when it ends. `essential` — keep moving under reduced motion (rarely right for text).
  - `chars` — the glyphs shown while a character is unresolved (default `"01"`).

## Returns

A `TextAnimation`: `playback` (the engine playback: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (the `SplitText` with the `parts`), `finished` (a promise that resolves when it ends or is stopped), `replay()` (starts again from the beginning with the same options and returns the new animation) and `stop()` (cancels it and puts the original text back). Calling any text animation on an element that is already animating stops the earlier one first.

## Example

```ts
import { decode } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "ACCESS GRANTED";

// Play it; keep the result to control it later
const anim = decode(title, { chars: "01", duration: 2000 });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the animation shows its end state at once.

## Common mistakes

- Calling it on an element that is hidden (`display: none`): the width measurement returns 0 and characters are not pinned.
- Expecting a terminal look from a proportional font: the characters are centred in their measured width, but a monospace font looks right for this effect.
