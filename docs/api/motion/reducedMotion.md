`reducedMotion()` answers one question: should this app avoid movement right now? It is `true` when the person asked
their operating system to reduce motion (the `prefers-reduced-motion: reduce` setting, followed live) or when your app
forced it on with `setReducedMotion(true)`. Animations that move a lot can make some people dizzy or nauseous, so every
March animation and component checks this value, and your own code should too.

## When to use

- You write your own animation code (a canvas loop, a custom scroll effect) and need to skip or shorten it: call
  `reducedMotion()`.
- You show a "Reduce motion" switch in settings: read it for the switch's state and write it with
  `setReducedMotion`.
- You only use `animate`, `spring`, `reveal` and the other `march/motion` helpers: you do not need to check; they
  already do. The engine ends non-essential animations at once when the value is true.

## How it works

The value combines two sources: the override set by `setReducedMotion` (when it is not `null`) and otherwise the system
media query. It is read through a signal, so calling `reducedMotion()` inside an `effect`, a computed value or JSX
makes that code re-run when the preference changes. Whenever it changes, `<html data-m-reduced>` is added or removed, so
CSS (the generated keyframe classes, `motion.css`) follows the same setting. Inside hot code that must not subscribe,
the engine uses an untracked read internally.

## Returns

`boolean`: `true` means reduce.

## Example

```tsx
import { reducedMotion, animate } from "march/motion";

function Welcome() {
  const wave = (el: HTMLElement) => {
    // skip the decorative wave for people who asked for less motion
    if (reducedMotion()) return;
    animate(el, "wobble");
  };
  return (
    <p>
      Welcome back <span ref={wave}>👋</span>
      {reducedMotion() ? <small> (animations are reduced)</small> : null}
    </p>
  );
}
```

## Common mistakes

- Reading it once at startup and storing the result in a constant: it changes while the app runs; call it where you
  need it.
- Skipping information along with the decoration: an indicator that shows real progress should still update; reduce
  the movement, not the meaning.
- Treating `false` as "the user wants motion": it only means they did not ask to reduce it.
