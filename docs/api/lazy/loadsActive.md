`loadsActive()` returns how many loads are running right now. It counts every load announced through March's load feed
(route and `lazy()` chunks, `march/net` requests, `march/ai`, `trackLoad`, `beginLoad`), except the ones marked
`background`, such as version polls and idle prefetches, which are not something the user waits for.

## When to use

- Inside an `onLoad` listener or an event handler, to ask "is the app idle?" (for example before taking a screenshot in
  a test, or before closing a loading screen): **loadsActive**.
- To react whenever the count changes: **onLoad**; every event carries the same number as `active`.

## How it works

It returns a plain counter: `beginLoad` increments it for a non-background load and the matching `end` call decrements
it. It is **not a signal**: reading it inside a computed value or a JSX expression will not update when the number
changes. Copy it into a signal from an `onLoad` listener when the UI must follow it.

## Returns

A number, `0` or more.

## Example

```ts
import { loadsActive, onLoad } from "march/lazy";

// resolve when the app has nothing left to load (useful in end-to-end tests)
export function whenSettled(): Promise<void> {
  if (loadsActive() === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const off = onLoad((e) => {
      if (e.type === "end" && e.active === 0) { off(); resolve(); }
    });
  });
}
```

## Common mistakes

- Using it in JSX or a computed value and expecting updates: it is not reactive. Use an `onLoad` listener that writes a
  signal.
- Expecting background loads in the count: they are excluded on purpose.
