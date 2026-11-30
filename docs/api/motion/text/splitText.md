`splitText(el, by?)` breaks an element's text into separate pieces (characters, words or lines), each in its own
`<span>`, so you can animate them one by one. It is the foundation every text effect stands on, and it keeps the text
accessible while it is split.

## When to use

- You want a custom per-letter or per-word animation that no built-in effect gives: **splitText**, then animate
  `parts` with `element.animate(...)` or the motion engine.
- You only need a ready effect (`rise`, `typewriter`, ...): call that effect; it splits and reverts for you.

## Parameters

- `el` - the element whose text is split. Its children are replaced until `revert()`.
- `by` - `"char"` (default), `"word"` or `"line"`. `"char"` falls back to `"word"` for scripts whose letters join
  (Arabic, Syriac, Mongolian, Indic ...), because cutting them apart breaks the shaping; the used unit is in `by` of
  the result.

## Returns

A `SplitText` object:

- `el` - the element. `text` - its full text.
- `by` - the unit actually used.
- `parts` - the pieces in reading order, each with a `--i` custom property holding its index.
- `visual` - the `aria-hidden` wrapper that holds the parts.
- `revert()` - puts the original child nodes back.

## How it works

The element gets two children: a visually hidden copy of the text (class `m-tx-sr`, read by screen readers and found
by search) and the `aria-hidden` wrapper `m-tx` with the pieces, so assistive technology never hears "M e r h a b a".
Characters are grapheme clusters (`Intl.Segmenter`), so "İ", "ğ", flags and family emoji stay whole. Words are wrapped
in `inline-block` spans that do not break inside. Nested markup (`<b>`, `<a>`) stays around the pieces for chars and
words. Lines are found by grouping words by their top edge (one layout read); for lines the markup is flattened to
text. Styles are set through the CSSOM, so it works under a strict CSP. Splitting an element again first reverts the
earlier split.

## Example

```ts
import { splitText } from "march/motion/text";

const el = document.querySelector<HTMLElement>("h1")!;
const s = splitText(el, "word");

s.parts.forEach((p, i) => {
  p.animate({ opacity: [0, 1], transform: ["translateY(20px)", "none"] }, { duration: 400, delay: i * 80, fill: "both" });
});

// When you are done
s.revert();
```

## Common mistakes

- Forgetting `revert()`: the element keeps the wrapper spans and the hidden copy.
- Changing the element's text yourself while split: the hidden copy and the parts will not match.
- Expecting lines to follow a resize: they are measured once, at the split.
