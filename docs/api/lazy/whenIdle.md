`whenIdle(fn, timeout)` runs `fn` when the browser has nothing better to do, so that non-urgent work (prefetching,
warming up a component, sending analytics) does not compete with rendering or input handling. It uses
`requestIdleCallback` where it exists and a short `setTimeout` elsewhere (Safari), and returns a function that cancels
the call if you change your mind. `lazy({ when: "idle" })` and the router's idle prefetch are built on it.

## When to use

- Deferred, low-priority work that must happen soon but not now: **whenIdle**.
- Work tied to something becoming visible: use `lazy({ when: "visible" })` or an IntersectionObserver.
- Work that must run at an exact time: `setTimeout`.

## Parameters

- `fn` — the function to run. It runs at most once.
- `timeout` — milliseconds after which the browser runs it even if never idle (default `2000`). It is passed as the
  `timeout` option of `requestIdleCallback`; the `setTimeout` fallback ignores it and waits 200 ms.

## Returns

A cancel function. Calling it before `fn` ran prevents the call; calling it afterwards does nothing. Use it in
`onCleanup` so work does not outlive the component that asked for it.

## Example

```ts
import { whenIdle } from "march/lazy";
import { onCleanup } from "march";

function Dashboard() {
  const Heavy = import("./HeavyPanel.tsx");
  // start downloading once the first paint is done, but cancel if the user leaves quickly
  const cancel = whenIdle(() => { void Heavy; }, 1500);
  onCleanup(cancel);
  return <main>…</main>;
}
```

## Common mistakes

- Doing user-visible work in it: it may be delayed up to `timeout` on a busy page.
- Forgetting to cancel: the callback still runs after the component has gone.
