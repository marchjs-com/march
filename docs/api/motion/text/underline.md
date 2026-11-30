`underline(el, options?)` draws a thin line under every line of the element's text, growing it from the start of the line
to the end. It emphasises a key phrase without changing the text or adding elements.

## When to use

- Draw attention to a word or phrase with a line that "writes itself": **underline**.
- A marker-pen band behind the text: `highlight`. A line through the text: `strike`.
- A coloured band that sweeps over the text and leaves: `gradientSweep`. Outlined letters that are drawn and filled:
  `strokeDraw`.
- A permanent, static underline needs no animation: use CSS `text-decoration`.

## How it works

The text is split into **lines** (found by measuring where the words wrap). Each line gets a `linear-gradient` of one
colour as `background-image`, placed at the bottom (`background-position` `0% 100%`, or `100% 100%` in right-to-left
text), no repeat, and the engine animates `background-size` from `0% 0.08em` to `100% 0.08em`. So the line is 0.08 em
thick, scales with the font size, and needs no extra DOM nodes.

- `color` (default `currentColor`, the text colour) is any CSS colour, including a `var(--m-primary)` expression.
- Defaults: `duration` 700 ms, `easing` `"in-out"`, `stagger` 160 ms between lines. The usual `TextOptions` apply
  (`delay`, `from`, `out`, `iterations`, `essential`).
- The mark stays after the animation (`keep: true`). Call `stop()` on the returned object to remove it and restore the
  original text; `out: true` draws it away instead.
- Because it is a background, it follows the text across wrapped lines, one stripe per line, and respects the text
  direction.
- With reduced motion the finished underline appears at once.

## Returns

A `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Example

```tsx
import { underline } from "march/motion/text";
import { onCleanup } from "march";

function Pitch() {
  let key!: HTMLElement;
  let anim: ReturnType<typeof underline> | undefined;

  // Underline the key phrase after the page has settled
  queueMicrotask(() => { anim = underline(key, { color: "var(--m-primary)", delay: 400 }); });
  onCleanup(() => anim?.stop());

  return <p>Ship <span bind:this={key}>without a build step</span>, every time.</p>;
}
```

## Common mistakes

- Putting it on a block element with a long paragraph: every wrapped line gets its own underline; wrap only the phrase
  in an inline element.
- Expecting it to disappear on its own: it stays until `stop()` or `out: true`.
- Passing a gradient or image to `color`: it must be a single CSS colour.
