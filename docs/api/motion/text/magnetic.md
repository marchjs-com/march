`magnetic(el, options?)` makes the characters of a text lean toward the mouse pointer when it comes near, and ease back when it leaves, so the text feels attracted to the cursor. It is a playful hover effect for hero headings and landing pages.

## When to use

- Text that reacts to the pointer by moving toward it: **magnetic**.
- Text that runs away from the pointer: **repel**.
- A whole card or button that follows the pointer: the `magnet` / `hoverParallax` gestures instead of text splitting.

## How it works

- The text is split into characters. While the pointer moves, each character within `radius` (default 120px) of the pointer moves toward it by up to `strength` pixels (default 14); the closer the pointer, the stronger the pull (strength scales by `1 - distance / radius`). Characters ease toward their target on the motion engine's clock, so global speed and "pause all" apply.
- The animation listens for `pointermove` on the window (the pointer does not have to be over the text) and `pointerleave` on the document, only while it exists. When the pointer leaves, characters ease back to rest and the per-frame work stops by itself.
- It does not end: it is kept (`keep: true`) until you call `stop()`, which removes the listeners and restores the plain text.
- With reduced motion nothing moves (unless `essential: true`). It uses the mouse position, so on touch screens without hover it does nothing visible.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 600` ms, `stagger: 30` ms, `easing: "out"`.

- `el` — the element whose text is animated (an `HTMLElement`). While the animation runs, its child nodes are replaced by the split text; the original nodes are put back when it ends or when you call `stop()`.
- `options` — optional `TextOptions`, all of them optional:
  - `by` — the unit that moves: `"char"` (grapheme clusters, so `İ`, `ğ`, flags and family emoji stay whole), `"word"` or `"line"`. Scripts whose letters join (Arabic, Indic, Mongolian) always fall back to words.
  - `duration` — milliseconds one part takes. `stagger` — milliseconds between the start of one part and the next. `delay` — milliseconds before the first part.
  - `easing` — an easing name (`"out"`, `"expo"`, `"back"`, `"spring"`…), a CSS easing string or a function. `from` — where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"` or `"random"`.
  - `out` — `true` plays it as an exit (backwards, ending hidden). `iterations` — repeat count (`Infinity` loops). `keep` — keep the split parts when it ends. `essential` — keep moving under reduced motion (rarely right for text).
  - `radius` — reach of the pointer in px (default 120). `strength` — the largest move in px (default 14).

## Returns

A `TextAnimation`: `playback` (the engine playback: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (the `SplitText` with the `parts`), `finished` (a promise that resolves when it ends or is stopped), `replay()` (starts again from the beginning with the same options and returns the new animation) and `stop()` (cancels it and puts the original text back). Calling any text animation on an element that is already animating stops the earlier one first.

## Example

```ts
import { magnetic } from "march/motion/text";

const heading = document.querySelector("h1") as HTMLElement;

// Letters lean toward the cursor within 160px, up to 18px
const effect = magnetic(heading, { radius: 160, strength: 18 });

// When the heading is removed or the page changes, release the listeners
// effect.stop();
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the characters do not move.

## Common mistakes

- Forgetting `stop()` when the element goes away: the window listener stays until you stop it (the animation is kept on purpose).
- Using it on long paragraphs: it reads every character's position on each frame while the pointer moves; use it on headings.
- Expecting `finished` to resolve: it is a continuous effect and resolves only when stopped.
