`createRoot(fn, parent?)` creates a new ownership scope: a place that owns every effect, computed, child component and
cleanup created while `fn` runs, and that can throw them all away at once by calling the `dispose` function `fn`
receives. It returns whatever `fn` returns.

## The mental model: owners

Every effect and computed in March has an *owner*, the scope that was active when it was created. A component is an owner;
so is each effect run. When an owner is disposed (a component is removed, an effect re-runs) everything it owns is
disposed first: nested effects stop, `onCleanup` callbacks run, event listeners are removed. This is how March avoids
leaks without you tracking subscriptions.

Code that runs inside a component is automatically inside an owner. Code that runs *outside* one (a script, a test, a
timer, a long-lived singleton) has none, so nothing would clean up its effects. `createRoot` supplies one.

## When to use

- A test or script that builds reactive code and wants to tear it down: `createRoot((dispose) => { …; dispose(); })`.
- A store or service created at module level with effects inside it, when you need a way to stop them.
- Building UI by hand with `h()` outside `render()`.
- Mounting an app yourself: `render()` already does this.
- Inside a component or effect you do not need it; you are already in an owner.

## How it works

- `fn(dispose)` runs immediately. While it runs the current owner is the new root and *no computation is tracking*, so
  reading a signal inside `fn` does not subscribe whatever called `createRoot`.
- The body runs inside a `batch`, so effects created or triggered inside run once after `fn` returns.
- By default the root is a child of the current owner (`parent` defaults to it): when that owner is disposed, the root
  is disposed with it, whether or not you called `dispose`. Pass `null` as `parent` to make a fully independent root that
  lives until you call `dispose`.
- `dispose()` runs cleanups and stops the effects, computeds and child components inside, in reverse order of creation.
  Calling it twice is harmless.

## Parameters

- `fn` — `(dispose) => T`, the work to run inside the root.
- `parent` — the owner to attach to. Default: the current owner. `null`: no parent.

## Returns

The value returned by `fn`.

## Example

```tsx
import { createRoot, signal, effect, onCleanup } from "march";

const count = signal(0);

const stop = createRoot((dispose) => {
  effect(() => {
    const id = setInterval(() => count.update((n) => n + 1), 1000);
    onCleanup(() => clearInterval(id)); // runs when the root is disposed
  });
  return dispose;
});

// later: stops the interval and the effect
stop();
```

## Common mistakes

- Creating effects outside any owner and never disposing them: they keep running (and keep their data alive) for the
  life of the page. Create them under a root and dispose it.
- Forgetting `null` as `parent` when you want a root to outlive the component that created it: by default it is
  disposed with that component.
- Reading signals directly in `fn` and expecting them to be tracked: a root is never tracking. Use an `effect`.
