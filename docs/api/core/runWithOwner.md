`runWithOwner(owner, fn)` runs `fn` as if it were still inside the component (or effect, or `<If>` branch) that `owner`
was captured from. It exists for code that runs *later*, after an `await`, in a timer, in an event callback, where March
has already forgotten who you belong to. Without an owner, an `onCleanup` is ignored, `useContext` returns only
defaults, and components you create never get disposed.

## When to use

- After your own `await` in a plain function: capture `const owner = getOwner()` before the `await` and run the rest
  inside `runWithOwner(owner, …)`.
- A timer, `postMessage` or WebSocket callback that renders a component or registers `onCleanup`.
- Inside a component written with `async` / `await`: the compiler already restores the owner after each `await`
  (it rewrites `await x` for you), so you do not need `runWithOwner` there.
- To make something independent of the current component, use `createRoot` instead.

## How it works

March keeps a "current owner" in a variable. Owners form a tree: each component, effect, `<If>` branch and `<For>` row
has one, and it records cleanups, child owners and provided context. `getOwner()` returns the current one.
`runWithOwner(owner, fn)` makes `owner` current, runs `fn`, and puts the previous owner back (also if `fn` throws). Reads inside
`fn` are **not tracked** (the listener is cleared as well), so it is for creating things, not for subscribing. It
does not re-run anything: it is a one-shot call and returns what `fn` returns. Capturing an owner does not keep it
alive: if it has been disposed by the time you use it, what you create has nothing to clean up with it.

## Parameters

- `owner` (`Owner | null`): the owner from `getOwner()`. `null` runs `fn` with no owner.
- `fn` (`() => T`): the code to run.

## Returns

`T`: the return value of `fn`.

## Example

```tsx
import { getOwner, runWithOwner, onCleanup, useContext } from "march";
import { ThemeCtx } from "./theme";

function Ticker() {
  const owner = getOwner();           // capture while the component is being created
  const host = document.createElement("div");

  const timer = setInterval(() => {
    // later: no owner here, so give it back
    runWithOwner(owner, () => {
      const theme = useContext(ThemeCtx);    // finds the provider above Ticker
      host.textContent = `tick (${theme})`;
      onCleanup(() => console.log("tick cleaned"));
    });
  }, 1000);
  onCleanup(() => clearInterval(timer));
  return host;
}
```

## Common mistakes

- Calling `getOwner()` after the `await`: by then the owner is gone. Capture it first.
- Expecting the work inside to be reactive: it is untracked; use `effect` inside if it must follow signals.
- Using a captured owner long after its component was removed: the cleanup you register will not run until that owner is
  disposed again, which may never happen.
