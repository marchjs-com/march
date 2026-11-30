`on(node, path, fn)` listens for changes at one path of a store, such as `"cart.items"`, or at a whole family of paths with
wildcards, such as `"users.*.name"`. The path is checked against the store's type, so a typo is a compile error.

## When to use

- Reacting to one part of the store from plain code (save to a server, send analytics, play a sound): **on**.
- Reacting to everything under a node with no path filter: `subscribe`.
- Showing store data in the UI: read it in JSX; you do not need a listener.
- A value computed from the store: `derive`.

## How it works

`on(node, path, fn)` returns an unsubscribe function. `node` is the store or any nested object or array of it, and
`path` is **relative to `node`**, written with dots: `"items"`, `"user.name"`, `"items.0.qty"`. Wildcards:

- `"*"` matches any single segment: `"users.*.name"` is the `name` of every user (array index or object key).
- `"**"` matches everything below that point: `"logs.**"`.

A listener hears a change when the changed path is at, below or above its pattern: `"cart.items"` is told about
`cart.items.3.qty` (inside) and about `cart` being replaced as a whole (an ancestor). It is called **synchronously**
right after the write.

`fn` receives an event: `{ path, op, value?, old?, args? }`.

- `path`: the full dotted path of the change, from the store root.
- `op`: `"set"`, `"delete"`, or an array operation (`"push"`, `"pop"`, `"shift"`, `"unshift"`, `"splice"`, `"sort"`,
  `"reverse"`, `"fill"`, `"copyWithin"`).
- `value` and `old`: the new and previous value (for `push` and `unshift`, `value` is the added items and `old` the
  previous length). With the typed path, `value` has the type found at that path.
- Inside `batch(() => { … })` the changes are collected and delivered after the batch as **one** event
  `{ op: "batch", path, changes: Change[] }`; a batch with several changes always arrives in this form, even when only one
  of them matches your path.

If `fn` throws, the error is rethrown in a microtask so that other listeners still run. The returned function removes
the listener; calling it twice is harmless. Listeners are not removed automatically with a component, so unsubscribe in
`onCleanup`.

## Parameters and returns

- `node`: a store node (a plain object is rejected with a `TypeError`).
- `path`: dotted path with optional `*` / `**`; typed against the node.
- `fn(event)`: the listener.
- Returns `() => void`.

## Example

```tsx
import { store, on } from "march/store";
import { onCleanup } from "march";

const app = store({ cart: { items: [] as { id: number; qty: number }[] }, users: {} as Record<string, { name: string }> });

function CartSync() {
  // Send the cart to the server whenever a line is added, removed or changed
  const off = on(app, "cart.items", (e) => {
    navigator.sendBeacon?.("/api/cart", JSON.stringify({ op: e.op, path: e.path }));
  });
  // Any user's name, whatever the key
  const off2 = on(app, "users.*.name", (e) => console.log("renamed", e.path, e.value));
  onCleanup(() => { off(); off2(); });
  return <p>Cart is synced</p>;
}
```

## Common mistakes

- Using a path relative to the root when `node` is nested: the path is relative to `node`.
- Not unsubscribing: the listener lives as long as the store.
- Doing heavy work in `fn` on every keystroke: wrap the writes in `batch` or debounce inside the listener.
- Passing a plain object: only a store node has the metadata `on` needs.
