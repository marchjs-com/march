`setNavigationWrapper(fn)` lets one module take control of **when** the page swap happens during a navigation. The
router prepares everything (loads the page, runs guards), then, instead of replacing the page at once, hands the actual
swap to your function as `apply`. Your function can run `apply()` right away, after an animation, or inside a View
Transition. `march/motion` uses it to animate pages; `null` removes the wrapper.

## When to use

- **App code: almost never.** To animate page changes call `pageTransitions()` from `march/motion`, which installs this for
  you and handles reduced motion and View Transitions.
- You build your own transition system and need to run code immediately before and after the DOM changes.

## How it works

One wrapper at a time; a new call replaces the old one. After the target route has loaded and its guards allowed it,
the router builds the swap as a function `apply` (it sets the location, the current match and the page tree in one
batch) and then:

- If a wrapper is set **and** this is not the first page **and** the page is not a `keep: true` page whose only change
  was its params, it awaits `fn(apply, { pop })`. `pop` is `true` when the move came from the back/forward buttons.
- Otherwise it calls `apply()` directly, with no wrapper involved.

The wrapper must call `apply()` exactly when the new page should appear; if it never does, the navigation never
finishes. It may return a promise; the router waits for it before restoring scroll. If a newer navigation started
meanwhile, the stale one is dropped by the router's own sequence check, but your wrapper should avoid applying a swap
that is no longer current (`march/motion` checks this).

## Parameters

- `fn` — `(apply: () => void, o: { pop: boolean }) => void | Promise<void>`, or `null` to remove it.

## Example

```ts
import { setNavigationWrapper } from "march/router";

// fade the page out, swap, fade in (a View Transition does this natively)
setNavigationWrapper(async (apply, { pop }) => {
  const app = document.getElementById("app")!;
  if (!pop) await app.animate({ opacity: [1, 0] }, { duration: 120 }).finished;
  apply();
  app.animate({ opacity: [0, 1] }, { duration: 120 });
});
```

## Common mistakes

- Forgetting to call `apply()`: the page never changes.
- Calling `apply()` twice.
- Installing it together with `pageTransitions()`: only the last one wins.
- Doing long work before `apply()`: the person is waiting on a blank navigation.
