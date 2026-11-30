`typeLoop(el, options?)` types a phrase, pauses, deletes it, then types the next phrase, over and over. It is the classic
"We build apps / sites / tools" headline effect, always with a caret.

## When to use

- A rotating list of phrases that should be typed and erased: **typeLoop**.
- One phrase typed once: `typewriter`.
- Phrases that slide in and out vertically (no typing, stable width): `wordCycle`; that cross-fade with a blur: `morph`.

## How it works

The phrases come from `options.words`, or, if you give none, from the element's own text split at `|` (trimmed, empty
pieces dropped): `<span>fast|small|accessible</span>`. The effect replaces the visible content with a text node and a
caret (`span.m-tx-caret`), and one clock value on the motion engine drives which characters of which phrase are shown.

- Typing and deleting each take `duration` ms per character (default **70**). After a phrase is typed it stays for
  `hold` ms (default **1200**), and every phrase has about 300 ms of rest after deleting. There is no `by`, `stagger` or
  `from`: the whole phrase is one run.
- `iterations` defaults to `Infinity`; give a number to stop after that many full rounds. It keeps its end state
  (`keep: true`) until you call `stop()`.
- The element's screen-reader text becomes all phrases joined with `", "`, so readers get the list once instead of
  hearing every keystroke. The visible text is `aria-hidden`.
- Reduced motion: the loop stays still at its start (an empty line with a caret).
- The animation pauses with "pause all" and off screen, like every engine animation.
- Characters are graphemes, so Turkish letters and emoji are never cut in half.

## Parameters and returns

`options` is `CycleOptions` (`TextOptions` without `by`, `stagger` and `from`, plus `words?: string[]`, `hold?: number`
and `duration`, which here is the time of one typed or deleted character). It returns a `TextAnimation`;
call `stop()` to put the original element text back.

## Example

```tsx
import { typeLoop } from "march/motion/text";
import { onCleanup } from "march";

function Headline() {
  let target!: HTMLElement;
  let anim: ReturnType<typeof typeLoop> | undefined;

  queueMicrotask(() => { anim = typeLoop(target, { words: ["fast apps", "small bundles", "accessible UIs"], hold: 1500 }); });
  onCleanup(() => anim?.stop());

  return <h1>We make <span bind:this={target}>fast apps</span></h1>;
}
```

## Common mistakes

- Using `|` inside a phrase: it is the separator; pass `words` instead.
- Thinking `duration` is the length of the whole loop: it is the time of one character (default 70 ms). Phrases stay on
  screen for `hold`.
- Forgetting `stop()` when the component is removed: the loop keeps running until stopped.
