`untrack(fn)` runs `fn` right now and returns its result, but signals read inside `fn` do **not** become dependencies
of whatever is running around it. Use it when a binding, `computed` or `effect` needs to look at a value once without
promising to re-run every time that value changes.

## When to use

- An `effect` should re-run when `$query` changes, but it also needs to know the current `$page` without re-running
  when the page changes: read `$page` inside `untrack`.
- Calling a function that reads signals internally (a logger, a helper) from inside a reactive context, when you do not
  want its reads to leak into your dependencies.
- For a single read, `$x.peek()` is shorter. Use `untrack` when the code that reads is not yours or reads several
  signals.
- When a signal should rarely be tracked at all: a plain variable or an event handler needs nothing.

## How it works

March keeps one "current listener": the binding, computed or effect that is running. Every signal read subscribes that
listener. `untrack` sets the listener to *nothing* while `fn` runs and restores it afterwards (also when `fn`
throws). The **owner** is untouched: cleanups registered inside `fn` with `onCleanup` and components created there still
belong to the surrounding owner and are disposed with it. Components and `<If>` / `<For>` bodies already run untracked,
so you rarely need it in JSX.

## Parameters

- `fn` (`() => T`): the function to run. It is called synchronously, once, with no arguments.

## Returns

Whatever `fn` returns.

## Example

```tsx
import { effect, untrack, signal } from "march";

const $query = signal("");
const $page = signal(1);

// re-runs when the query changes; reading the page does not subscribe
effect(() => {
  const q = $query();
  const page = untrack(() => $page());
  console.log(`search "${q}" on page ${page}`);
});

$page.set(2);        // nothing logged: the effect does not depend on $page
$query.set("march"); // logs: search "march" on page 2
```

## Common mistakes

- Wrapping the thing you *want* to be live: `untrack(() => $count())` inside a text binding never updates.
- Expecting it to defer or batch work: `fn` runs immediately; use `batch` to group writes.
- Expecting it to detach ownership: cleanups and components created inside are still disposed with the outer owner; use
  `createRoot` for an independent lifetime.
