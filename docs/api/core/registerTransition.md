`registerTransition(name, fn)` adds a named animation to the `transition:` directive. Once you register `"pop"`, any
element can write `<div transition:pop>` and March runs your function when that element is added to the page ("in") and when it
is removed ("out"). It is the extension point that `march/motion` uses to add `blur` and `fly` and the smoother versions
of `fade`, `slide` and `scale`.

## When to use

- You need your own enter / leave animation and want to use it with the same `transition:name` syntax everywhere.
- Writing a library or plugin that ships transitions (this is what `march/motion` does).
- To animate one element once, call your animation API directly; to define a transition from keyframes use
  `defineTransition` from `march/motion`, which calls `registerTransition` for you.
- The three built-ins (`fade`, `slide`, `scale`) work without registering anything (plain CSS classes).

## How it works

Writing `transition:name={options}` on an element makes March look the name up:

1. A transition registered with `registerTransition` wins. On creation March schedules `fn(el, options, "in")` in a
   microtask (after the element is in the DOM). It also stores a **leave hook**: when the element is removed by `<If>`,
   `<For>`, `<Switch>` or any region, March calls `fn(el, options, "out")` and keeps the element in the page until the
   returned promise settles, then removes it. Errors in the out animation are swallowed so the element is still removed.
2. Otherwise the built-in CSS ones `fade`, `slide`, `scale` are used (`m-t-*-in` / `-out` classes; the leave waits for
   `animationend`, or `options.duration` ms, 400 by default).
3. An unknown name throws `March: unknown transition "name"`.

Registering the same name again replaces the earlier function. The registry is global to the page.

## Parameters

- `name` (`string`): the word after `transition:` in JSX.
- `fn` (`(el: Element, opts: unknown, dir: "in" | "out") => Promise<void> | void`): `el` is the element, `opts` is the
  value given in JSX (`transition:pop={{ duration: 300 }}`; `true` when written without a value), and `dir` says whether
  it is entering or leaving. For `"out"` return a promise that resolves when the animation has finished.

## Returns

Nothing (`void`).

## Example

```tsx
import { registerTransition, If } from "march";

// a "pop" transition with the Web Animations API
registerTransition("pop", (el, opts, dir) => {
  const o = (opts && typeof opts === "object" ? opts : {}) as { duration?: number };
  const frames = [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }];
  const anim = el.animate(dir === "in" ? frames : [...frames].reverse(), { duration: o.duration ?? 200, fill: "both" });
  return anim.finished.then(() => undefined);   // for "out", March waits for this
});

function Notice(props: { show: boolean }) {
  return <If when={props.show}>
    <p transition:pop={{ duration: 250 }}>Saved</p>
  </If>;
}
```

## Common mistakes

- Returning nothing from the `"out"` call: the element is removed immediately and the animation is cut. Return the promise.
- Registering after the first element was created: that element already threw "unknown transition".
- Respecting motion preferences is your job here: check `prefers-reduced-motion` (the `march/motion` transitions do).
- Animating layout properties: use `transform` and `opacity`.
