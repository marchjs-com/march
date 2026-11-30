`counter(el, options?)` counts the number inside the text from `0` up to its value and formats it for the locale while it counts: `₺12.500` becomes a number that runs from `₺0` to `₺12.500`. Use it for statistics, prices and scores that should feel earned.

## When to use

- A statistic or price that counts up when it appears: **counter**.
- Digits that roll like a mechanical wheel: **odometer**.
- A number that follows data you update, with no element: **animateValue**.

## How it works

- It reads the **first number** in the element's text (`parseNumber`), keeps whatever text is before and after it (`₺`, `%`, `users`), and writes `before + formatted number + after` on every frame. The number goes from `start` (default `0`) to `end` (default: the number in the text) with the `"expo"` easing in 1600 ms.
- Number parsing is a heuristic: a `.` or `,` followed by exactly three digits is a thousands separator (`1.250` is 1250); otherwise the last separator is the decimal point (`1,5` is 1.5, `12.500,75` is 12500.75). The decimals shown default to the number of decimals in the text; set `decimals` to override.
- The output is formatted with `Intl.NumberFormat` using `locale`, or else the nearest `lang` attribute above the element, or else the browser's language. So the same text can read `12.500` in Turkish and `12,500` in English.
- The accessible copy keeps the final text, so a screen reader hears `₺12.500` once, never the intermediate values. When it ends, the original text is restored.
- It runs on the motion engine, so the global speed, "pause all" and slow motion apply.

## Parameters

Defaults of this animation: `by: "word"`, `duration: 1600` ms, `stagger: 0` ms, `easing: "expo"`.

- `el` — the element whose text is animated (an `HTMLElement`). While the animation runs, its child nodes are replaced by the split text; the original nodes are put back when it ends or when you call `stop()`.
- `options` — optional `TextOptions`, all of them optional:
  - `by` — the unit that moves: `"char"` (grapheme clusters, so `İ`, `ğ`, flags and family emoji stay whole), `"word"` or `"line"`. Scripts whose letters join (Arabic, Indic, Mongolian) always fall back to words.
  - `duration` — milliseconds one part takes. `stagger` — milliseconds between the start of one part and the next. `delay` — milliseconds before the first part.
  - `easing` — an easing name (`"out"`, `"expo"`, `"back"`, `"spring"`…), a CSS easing string or a function. `from` — where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"` or `"random"`.
  - `out` — `true` plays it as an exit (backwards, ending hidden). `iterations` — repeat count (`Infinity` loops). `keep` — keep the split parts when it ends. `essential` — keep moving under reduced motion (rarely right for text).
  - `start`, `end`, `decimals`, `locale` — the `CounterOptions` of this animation: where it starts (default `0`), where it ends (default: the number in the text), how many fraction digits to show (default: as in the text) and the number format locale (default: the nearest `lang` attribute).

## Returns

A `TextAnimation`: `playback` (the engine playback: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (the `SplitText` with the `parts`), `finished` (a promise that resolves when it ends or is stopped), `replay()` (starts again from the beginning with the same options and returns the new animation) and `stop()` (cancels it and puts the original text back). Calling any text animation on an element that is already animating stops the earlier one first.

## Example

```ts
import { counter } from "march/motion/text";

const stat = document.querySelector("#revenue") as HTMLElement;
stat.textContent = "₺12.500";          // the number to reach
stat.lang = "tr";                      // formats as 12.500 (use "en" for 12,500)

// Count from 0 to 12.500; show no decimals
counter(stat, { decimals: 0, duration: 2000 });

// Count between two chosen values instead of 0 to the text's number
counter(document.querySelector("#score") as HTMLElement, { start: 40, end: 98, locale: "en" });
```

## Accessibility and keyboard

Screen readers hear the text once: the element keeps a visually hidden copy and the moving parts sit in an `aria-hidden` wrapper, so nobody hears "M e r h a b a". With reduced motion enabled in the system, the animation shows its end state at once.

## Common mistakes

- Text with no number: the counter shows the text followed by `0` (or by `end` if you pass it). Give it a number in the text, or pass `end`.
- Writing `1.250` for one and a quarter: it is read as 1250. Use `1,25` in Turkish or pass `end` and `decimals` explicitly.
- Long numbers in a fixed-width box: the width changes while counting. Give the element `font-variant-numeric: tabular-nums` so the digits do not jump.
