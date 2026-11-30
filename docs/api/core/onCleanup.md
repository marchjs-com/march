`onCleanup` registers a function that March calls when the current **owner** goes away or runs again. It is where you
undo whatever you started: stop a timer, remove a listener, close a socket, abort a request.

An *owner* is whatever is running your code right now: a component, an effect, a `<For>` row, an `<If>` branch. March
keeps a tree of owners, and everything created under an owner (child components, effects, queries, your cleanups) is
disposed with it. That is how March has no "unmount" hooks to remember: you register the cleanup next to the thing it
cleans.

## When to use

- You start something that outlives a single run: `setInterval`, `addEventListener` on `window`, a `WebSocket`, an
  `IntersectionObserver`.
- Inside an `effect` that re-runs: the cleanup runs before each re-run, so the next run starts from a clean state.
- Listeners you attach to elements **you** create in JSX (`on:click`) do not need it; March removes those with the element.

## How it works

`onCleanup(fn)` pushes `fn` onto the list of the *current owner* and returns `fn`. The owner calls its cleanups when:

- it is **disposed**: the component's branch disappears (`<If>` turns false, a `<For>` row is removed, the route changes,
  `render()`'s dispose function is called);
- it **re-runs**, if it is an effect (or a computed): before the new run starts, the previous run's cleanups run.

Cleanups run in the order they were registered. If you call `onCleanup` where there is no owner (module top level, a
plain timer callback, after an `await` in an async function that did not restore its owner), nothing will ever call it,
and in development March warns: "onCleanup() outside a component or effect never runs." In an async component the compiler
restores the owner after each `await`, so `onCleanup` still works there. In your own async code, capture
`getOwner()` before the `await` and use `runWithOwner`.

## Parameters

- `fn` — `() => void`, the cleanup to run.

## Returns

The same function you passed, so you can keep a reference or call it yourself earlier.

## Example

```tsx
import { onCleanup, effect } from "march";

function WindowWidth() {
  let $width = window.innerWidth;

  // a listener on window is not removed with our elements, so we remove it
  const onResize = () => { $width = window.innerWidth; };
  window.addEventListener("resize", onResize);
  onCleanup(() => window.removeEventListener("resize", onResize));

  // in an effect, the cleanup runs before every re-run as well
  effect(() => {
    const id = setTimeout(() => console.log("stable at", $width), 500);
    onCleanup(() => clearTimeout(id)); // debounce: the previous timer is cancelled
  });

  return <p>{$width}px</p>;
}
```

## Common mistakes

- Calling it outside any owner (a plain `setTimeout`, module top level): it never runs.
- Registering it conditionally and forgetting the other path: register the cleanup in the same place you start the thing.
- Expecting cleanups to run when a **signal** changes: they run when the *owner* re-runs or ends. A component runs once, so
  its cleanups run only when it is removed; put re-running work in an `effect`.
