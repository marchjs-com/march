`revealOnScroll(el, options)` is the engine behind `Reveal`, exported on its own. It does the same job on an element you
already have: hide its children (or the element) until it scrolls into view, then animate them in one after another.
Because it takes a plain element it also works as an action in markup, and it is what the landing components use
internally for their entrances.

## When to use

- You have an element or a component's root and want the entrance without an extra wrapper: **`revealOnScroll`**.
- You are writing JSX and a wrapper is fine: use the **Reveal** component instead.
- Reveal part of a component you are building: call it with `select` and pass the result to `onCleanup(...)` so it stops with
  the component.

## Parameters

- `el` — the element to observe. It gets the class `m-reveal`.
- `options` — a `RevealOptions` object: `effect` (`"fade"`, `"up"` default, `"down"`, `"start"`, `"end"`, `"scale"`,
  `"blur"`, `"flip"`, `"none"` or `{ from, to }`), `easing` (default `"expo"`), `stagger` (ms, 70), `delay` (0),
  `duration` (720), `distance` (28 px), `scrub`, `self`, `select`. Anything else (or no object) means defaults.

## Returns

A function that stops the reveal (disconnects the observer or the scroll timeline). Called by the owner's cleanup when
you use it through `use:` or `onCleanup(...)`. With `effect: "none"` it only marks the element `is-revealed` and the
returned function does nothing.

## How it works

It adds `m-reveal` and, unless the effect is `"none"`, `is-pending` (CSS hides the targets). When the element is about
8 % in view it plays each target with the motion engine, delayed by `delay + index * stagger`, then swaps `is-pending`
for `is-revealed`; it plays once. With `scrub` it instead builds a scroll timeline tied to the element's passage. With
reduced motion the content is shown without animation.

## Example

```tsx
import { revealOnScroll } from "march/landing";
import { onCleanup } from "march";

// as an action: the list items rise one after another
function Steps() {
  return <ol use:revealOnScroll={{ effect: "up", stagger: 80 }}>
    <li>Sign up</li><li>Connect</li><li>Ship</li>
  </ol>;
}

// inside a component: reveal only the cards of a grid, stop with the component
function Grid() {
  const grid = <div class="grid"><article class="card">A</article><article class="card">B</article></div> as HTMLElement;
  onCleanup(revealOnScroll(grid, { effect: "scale", select: ".card" }));
  return grid;
}
```

## Common mistakes

- Calling it again on the same element: classes and observers stack; call it once and keep the stop function.
- Forgetting to stop it when you call it by hand outside an owner: wrap it in `onCleanup(...)`.
- Writing `use:reveal`: the action is named after the function, `use:revealOnScroll`.
