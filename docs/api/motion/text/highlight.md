`highlight(el, options?)` draws a marker-pen highlight behind the text, line by line, as if someone were underlining the important part with a highlighter. The mark stays after it is drawn.

## When to use

- Marking an important phrase in running text: **highlight**.
- A line under the text: **underline**; a line through it: **strike**.
- A temporary colour accent that does not stay: **gradientSweep**.

## How it works

- Each line part gets a `background-image` (a flat gradient of `color`, default 55% of `var(--m-warning, #facc15)` mixed with transparent) sized 45% of the line height in the lower part of the line, and its `background-size` animates from `0% 45%` to `100% 45%`. The mark grows from the start of the line in the reading direction (from the right in RTL text).
- Unlike entrances, it keeps its result: after it ends the mark stays, and the line parts stay in the DOM until you call `stop()`, which removes the mark and puts the plain text back. Pass `out: true` to wipe the mark away again.
- `color` takes any CSS colour (`"#fde68a"`, `"hsl(48 100% 70% / .6)"`, a variable). Use a semi-transparent colour so the text stays readable.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "line"`, `duration: 700` ms, `stagger: 160` ms, `easing: "in-out"`.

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
import { highlight } from "march/motion/text";

const phrase = document.querySelector("mark.key") as HTMLElement;

// Draw a soft yellow marker over the phrase
const mark = highlight(phrase, { color: "hsl(48 100% 60% / 0.55)", duration: 900 });

// Later: remove the marker and restore the plain text
// mark.stop();
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the effect jumps to its end state at once.

## Common mistakes

- Using an opaque colour: it covers the text instead of sitting behind it. Use a semi-transparent colour.
- Resizing the window after it is drawn: the mark follows the lines measured at the call and is not redrawn when the line breaks change.
