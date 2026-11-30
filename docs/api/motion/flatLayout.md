`flatLayout()` answers: is the page flat right now? A tool turns flat on with `motion.flat(true)` (the page designer
does, for its canvas) so that the page holds still while someone edits it: no animation, transition or scroll effect
runs, and every part that a scroll would change (a pinned story, a horizontal scroller, a marquee, a carousel) lays
its pieces out one under the other, so each one can be seen, selected and edited. A component that changes its
layout with scrolling reads `flatLayout()` and draws its stacked form while it is `true`.

## When to use

- You write a component whose layout depends on scrolling or time (it pins, slides or loops): read `flatLayout()` and
  draw every step stacked while it is `true`.
- You build a tool that shows a page for editing (a designer, a screenshot tool): turn it on with `motion.flat(true)`
  and off again with `motion.flat(false)` when the tool closes.
- You only animate: you do not need it. While the page is flat, `reducedMotion()` is `true` too, so `animate` and the
  other helpers already end at once.

## How it works

It reads a signal, so calling it inside an `effect`, a computed value or JSX re-runs that code when flat changes. While
it is `true`, `<html data-m-flat>` is set (and `data-m-reduced`, as flat also reduces motion), and a small style sheet
loaded on first use stops CSS animations and transitions everywhere; components keep their own stacked styles under
`:root[data-m-flat]`. Flat is not saved: it lasts until the tool turns it off. `motion.now.flat()` reads it without
subscribing, for hot code.

## Returns

`boolean`: `true` while the page is flat.

## Example

```tsx
import { flatLayout } from "march/motion";

// a slide show that pins and turns slides with the scroll; flat, it shows every slide one under the other
function Steps(props: { steps: string[] }) {
  return () =>
    flatLayout() ? (
      <ol class="steps-stacked">{props.steps.map((s) => <li>{s}</li>)}</ol>
    ) : (
      <div class="steps-pinned">{props.steps.map((s) => <section>{s}</section>)}</div>
    );
}
```

## Common mistakes

- Hiding steps while flat: flat exists so every part is visible at once; show them all, stacked.
- Turning flat on in an app for its visitors: it is for tools that edit a page; for people who want less movement use
  `setReducedMotion`.
- Forgetting to turn it off when the tool closes: the page stays still until `motion.flat(false)`.
