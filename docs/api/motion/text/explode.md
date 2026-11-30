`explode(el, options?)` bursts the text apart: every character flies off in a random direction, spins, scales and fades out, starting from the middle of the text. It is an **exit**: the catalog (`TEXT_ANIMATIONS`) lists it in the `"exit"` family, apart from the entrances.

## When to use

- Removing text with a bang (a deleted item, a game over): **explode**.
- Assembling text from scattered pieces: **implode**, or `explode(el, { out: true })`.
- Quietly fading text out: `fade(el, { out: true })`.
- A whole element or a list of elements moving as one block, not letter by letter: **animate** / **animateList** from `march/motion`.

## How it works

- Each character moves from its place to a random offset (up to 5em horizontally, 4em vertically), rotates up to 360 degrees, changes scale between 0.3 and 1.8, and fades `opacity` from 1 to 0. Offsets are drawn at the call, so every explosion differs.
- As an exit it keeps the parts when it ends, so the text stays **invisible** until you call `stop()`, which restores the plain text. Pass `{ out: true }` for the opposite: the characters fly back and assemble, and the plain text returns by itself.
- It starts at the center (`from: "center"`) with 8 ms between characters, so the burst spreads outward fast.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 900` ms, `stagger: 8` ms, `easing: "in"`, `from: "center"`.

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
import { explode } from "march/motion/text";

const label = document.querySelector("#message") as HTMLElement;

// Blow the text apart, then remove the element once it has finished
const anim = explode(label);
await anim.finished;
label.remove();

// To bring the text back instead of removing it: anim.stop() restores it
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the burst jumps to its end state.

## Common mistakes

- Treating it like an entrance: after it ends the text is gone until `stop()`; the page looks empty.
- Calling `replay()` and expecting the same pattern: the offsets are random each time.
