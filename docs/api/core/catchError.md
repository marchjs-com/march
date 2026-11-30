`catchError(fn, handler)` runs `fn` and sends any error thrown by the effects, computeds and components created inside it
to `handler`, instead of letting it crash the page. It returns what `fn` returns, or `undefined` if `fn` itself threw.

## The problem it solves

In March the UI is built from many small reactive pieces that run at different times: an effect may throw during an
update, long after the code that created it has returned. A normal `try { … } catch` around the creation cannot see that
later error. `catchError` instead installs an *error handler on the owner* (see `createRoot`): any error from a
computation owned by that scope, now or on a later re-run, is delivered to it.

## When to use

- Protect one part of the page so that a failure in it shows a fallback instead of breaking everything: use `<Try>` in
  JSX, which is built on `catchError`.
- Code outside components (a script, a store) that creates effects and wants their errors reported to you: **catchError**.
- A plain synchronous call that might throw: normal `try / catch`.

## How it works

`catchError` creates a child owner of the current one, stores `handler` on it, and runs `fn` with that owner active.

- If `fn` throws synchronously, the error goes to `handler` and `catchError` returns `undefined`.
- If an effect or computed created inside `fn` throws (on its first run or any later run), the error is passed up the
  owner chain to the *nearest* handler. A nested `catchError` is nearer than an outer one.
- If no handler exists up the chain, the error is thrown again in a microtask, so it shows up in the console as an
  uncaught error and is visible to `window.onerror`.
- The scope is owned by the current owner, so it is cleaned up when that owner is.

## Parameters

- `fn` — the function to run. Create effects, computeds or components inside it.
- `handler` — `(error: unknown) => void`, called for each error. Typically stores it in a signal or logs it.

## Returns

`fn`'s return value, or `undefined` when `fn` threw directly.

## Example

```tsx
import { signal, effect, catchError, createRoot } from "march";

const message = signal("");
const data = signal<{ name: string } | null>(null);

createRoot(() => {
  catchError(
    () => {
      effect(() => {
        // throws while data() is still null; the error ends up in the handler, not in the console
        message.set(data()!.name.toUpperCase());
      });
    },
    (error) => message.set(`Failed: ${(error as Error).message}`),
  );
});
```

## Common mistakes

- Wrapping an async function: errors after the first `await` are not seen. Use an async component with `<Try>`, or
  catch inside the function.
- Using `catchError` to hide errors: the handler decides what happens; at least log it.
- Expecting event handlers to be caught: a throw in `on:click` is not inside a reactive scope and goes to the browser.
