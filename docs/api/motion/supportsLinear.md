`supportsLinear()` answers one question: can this browser run the CSS `linear()` easing function? Springs and bounces
are not simple curves, so March turns them into long `linear(0, 0.2, 0.6, ...)` lists that the browser can play natively
(off the main thread, with the Web Animations API). Older browsers do not understand `linear()`; this function tells you
which case you are in.

## When to use

You rarely need it. The motion engine calls it for you: when an easing is a `linear()` curve and the browser lacks
support, the engine swaps in a close `cubic-bezier()` so the animation still runs natively, instead of dropping to
JavaScript. Call it yourself only when you write CSS or `Element.animate()` code by hand that uses the `css` string of a
spring or bounce `Ease`, and want to choose a fallback of your own.

## How it works

The first call asks the browser with `CSS.supports("animation-timing-function", "linear(0, 1)")` and remembers the
answer, so later calls are free. Where there is no `CSS` object at all (server rendering, some test environments) the
answer is `false`.

## Parameters

None.

## Returns

`true` when `linear()` works, `false` otherwise.

## Example

```ts
import { springEase, supportsLinear } from "march/motion";

const bouncy = springEase({ stiffness: 260, damping: 14 });

// bouncy.css is a long linear(...) string. Use it natively only where it is understood.
const el = document.querySelector<HTMLElement>(".card")!;
el.animate(
  [{ transform: "scale(.8)" }, { transform: "scale(1)" }],
  { duration: 500, easing: supportsLinear() ? bouncy.css! : "cubic-bezier(.34, 1.56, .64, 1)" },
);
```

## Common mistakes

- Calling `ease.css` of a spring directly in `Element.animate()` without checking: in a browser without `linear()` the
  easing is ignored and the animation runs with a plain straight line. Prefer `animate()` from `march/motion`, which
  already picks the fallback.
- Expecting the result to change while the page is open; it is decided once.
