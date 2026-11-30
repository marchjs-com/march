`navigationSignal()` returns the `AbortSignal` of the navigation in progress. It is aborted the moment another
navigation starts, so work that belongs to the old page (a fetch a lazy page began) can stop instead of finishing for
nobody.

## When to use

When a page or a guard starts a request while it loads and the person may click elsewhere before it ends: pass the
signal to `fetch`. For work that belongs to a component's whole life (not just its navigation), use the component's own
cleanup (`onCleanup`) instead.

## How it works

The router creates a fresh `AbortController` every time a navigation starts and aborts the previous one first.
`navigationSignal()` returns that controller's signal, or `undefined` before the first navigation. It is a plain
function, not a reactive value: call it at the moment you start the request and keep the result. A request whose signal
aborts rejects with an `AbortError`; catch it and ignore it.

## Example

```tsx
import { navigationSignal } from "march/router";

// pages/users.tsx: a guard or loader that fetches while the page loads
export async function guard() {
  try {
    const res = await fetch("/api/permissions", { signal: navigationSignal() });
    return res.ok;
  } catch (e) {
    // the person clicked elsewhere: the navigation was replaced, nothing to do
    if ((e as Error).name === "AbortError") return;
    throw e;
  }
}
```

## Common mistakes

- Calling it once at module level: it is the signal of the navigation running then; read it inside the work.
- Not handling `AbortError`: an aborted fetch rejects, and an unhandled rejection reaches the console.
