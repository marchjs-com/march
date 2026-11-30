`wordCycle(el, options?)` rotates through a list of words or short phrases in one spot: the current word rolls out at
the top while the next rolls in from below, forever. It is the "We build [apps / sites / tools]" effect without typing.

## When to use

- A headline with one changing word, where the layout must not jump: **wordCycle**.
- The same idea with typing and deleting and a caret: `typeLoop`.
- Phrases that dissolve into each other with a blur instead of sliding: `morph`.
- A list that is meant to be read in full (features, steps): show a real list; a cycle hides all but one item.

## How it works

The words come from `options.words`, or from the element's own text split at `|` (trimmed, empty pieces dropped):
`<span>fast|small|accessible</span>`. Every word is placed in the **same grid cell** (`display: inline-grid`,
`overflow: hidden`), so the element is as wide as its widest word and the text around it does not move when a shorter
word is shown. Only the active word is visible.

Each word spends `hold + duration` ms in the cycle (`hold` defaults to **1600** ms, `duration` to **500** ms: the change
time). In the last `duration` ms the active word slides
up out of its cell (`translateY` to 100% above, opacity to 0) and, at the start of its turn, the word enters from below
the same way. The effect is a loop (`iterations: Infinity` by default); it keeps its state until `stop()`.

- `duration` is the change time, the roll from one word to the next. There is no `by`, `stagger` or `from`, and `easing`
  has no effect: the roll has its own soft curve.
- The screen-reader text is the words joined with `", "`; the visible stack is `aria-hidden`, so readers do not hear the
  words flip by.
- Pauses with "pause all" and off screen. With reduced motion it stays at the first word.
- With one word it just shows that word.

## Parameters and returns

`options`: `CycleOptions` = `TextOptions` without `by`, `stagger` and `from`, plus `words?: string[]`, `hold?: number`
and `duration` (the change time, default 500). Returns a `TextAnimation`;
`stop()` puts the original element content back.

## Example

```tsx
import { wordCycle } from "march/motion/text";
import { onCleanup } from "march";

function Hero() {
  let slot!: HTMLElement;
  let anim: ReturnType<typeof wordCycle> | undefined;

  queueMicrotask(() => { anim = wordCycle(slot, { words: ["apps", "sites", "tools"], hold: 1400 }); });
  onCleanup(() => anim?.stop());

  return <h1>We build <span bind:this={slot} class="accent">apps</span></h1>;
}
```

## Common mistakes

- Giving `words` a long phrase beside very short ones: the element takes the widest phrase's width.
- Putting `|` inside a word when you rely on the text split; use the `words` option.
- Forgetting `stop()` on unmount: the loop keeps running.
