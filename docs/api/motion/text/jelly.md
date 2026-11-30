`jelly(el, options?)` makes each character wobble like jelly: it squashes wide and flat, stretches tall and thin, and settles after a few shrinking swings. The characters are visible the whole time; only their shape moves.

## When to use

- Playful feedback on text that is already visible (a hover, a click, a new value): **jelly**.
- A bouncy appearance from nothing: **elastic** or **bounceIn**.
- A jump on loop: **bounce**.
- A whole element or a list of elements moving as one block, not letter by letter: **animate** / **animateList** from `march/motion`.

## How it works

- Seven `transform: scale(x, y)` keyframes: `(1, 1)`, `(1.3, 0.7)` at 30%, `(0.75, 1.25)` at 40%, `(1.15, 0.85)` at 50%, `(0.95, 1.05)` at 65%, `(1.05, 0.95)` at 75% and `(1, 1)`. There is no opacity change, so the text is already on screen when it starts; it is a shape effect more than an entrance.
- The `"linear"` easing keeps the pre-computed squash and stretch exact; characters start 40 ms apart.
- It is an entrance: it plays once and, when it ends, the split is removed and the plain text comes back, so the finished page has no extra markup. Pass `{ out: true }` to play it as an exit instead: it runs backwards, ends hidden and leaves the parts in place until you call `stop()`.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "char"`, `duration: 900` ms, `stagger: 40` ms, `easing: "linear"`.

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
import { jelly } from "march/motion/text";

const price = document.querySelector("#price") as HTMLElement;

// Wobble the price when it changes, so the eye notices it
function onPriceChange(next: string) {
  price.textContent = next;
  jelly(price, { duration: 700 });
}
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the entrance jumps straight to its end state (the text simply appears).

## Common mistakes

- Expecting the markup to stay split after it ends: entrances restore the plain text. Pass `keep: true` only if you need the parts afterwards.
- Changing the element's text while it runs: the split is a snapshot of the text at the call. Start the animation again after the text changes.
- Playing an exit with `out: true` and forgetting `stop()`: the text stays hidden until you stop it.
- Expecting the text to be hidden before it plays: jelly never hides it. Hide the element yourself, or use an entrance such as **elastic**.
