`channel<Payload>(name, options?)` creates one typed message channel: a named line on which parts of your app that do
not know each other can talk. One part calls `emit(payload)`, any number of others listen with `on(fn)`. Nothing has
to import the sender and nothing has to pass props down: a cart button can tell a header badge, a toast and an
analytics module that "the cart changed" without any of them referencing the others.

## When to use

- One or two channels, declared next to the code that uses them: **channel()**.
- An app with many channels: declare them together with **defineChannels** so every name and payload lives in one file
  and wildcard listeners (`"cart.*"`) are typed.
- State that many parts *read* (the current user, the cart items): a store or a signal. A channel carries events
  ("something happened"); a `sticky` channel only remembers the last event for late listeners.
- Two copies of the same widget must not hear each other: `scoped: true` plus `<ChannelScope>`.

## How it works

`channel` only creates a handle; the message line itself (listeners, last value, kept messages) lives on a bus, which
is created the first time it is used. Calling `channel("x")` twice with the same name reaches the same line, but
declare options once: a second declaration with different options logs a warning in development and the first wins.

- `emit(payload)` delivers synchronously to every listener, highest `priority` first, then in subscribe order. A
  channel of `void` takes no argument. A listener that throws never stops the others (see `setChannelErrorHandler`).
- `on(fn, opts?)` subscribes and returns the unsubscribe function. Inside a component or effect it is removed with its
  owner, so you do not clean up by hand. `once(fn)` hears one message; `once()` with no function returns a promise
  of the next one.
- `last()`, `history()` and `toSignal()` read the kept message, the kept list and a signal that updates on every emit
  (even with an equal payload). `listeners()` counts subscribers. `off(fn)` removes a listener by reference.
- Options: `sticky` keeps the last message and gives it to a listener that subscribes later (like `replay: 1`);
  `replay: n` keeps the last n (oldest first); `crossTab` also delivers to the other tabs of the same origin through a
  `BroadcastChannel` (payloads must be structured-cloneable; a new tab catches up with a sticky value; those messages
  arrive with `from === "tab"`); `async` delivers in a microtask; `scoped` uses the nearest `<ChannelScope>`.
- A listener may opt out of the replay with `{ replay: false }`, or be async by itself.
- Emitting from listeners in a loop is stopped after 100 nested emits and reported as an error.

## Example

```tsx
import { channel } from "march/channel";

// declared once, in a shared module
export const cartChanged = channel<{ count: number }>("cart.changed", { sticky: true });

function AddToCart(props: { id: string }) {
  let $count = 0;
  return <button on:click={() => { $count++; cartChanged.emit({ count: $count }); }}>Add</button>;
}

function CartBadge() {
  let $n = 0;
  // removed automatically when CartBadge is disposed; sticky: gets the last count at once
  cartChanged.on((p) => { $n = p.count; });
  return <span class="badge">{$n}</span>;
}
```

## Common mistakes

- Using a channel as storage: read the current state from a store or a signal; use channels for "this happened".
- Calling `on` in an event handler or timer: those run with no owner, so the listener is never removed. Subscribe in
  setup, or keep the returned function and call it.
- Expecting a sticky message to be re-sent to listeners that already heard it: it is only given to late subscribers.
- Passing functions, DOM nodes or class instances through a `crossTab` channel: they cannot be cloned and the error is
  reported.
