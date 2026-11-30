`subscribe(node, fn)` calls `fn` for every change at or below a store node, with no path filter. It is the plain "tell me
whenever this part of the store changes" hook for code that lives outside components: saving, logging, syncing.

## When to use

- You care about any change of a whole node (a cart, a form, the settings): **subscribe**.
- Only one path, or a pattern such as every user's name: `on(node, "path", fn)`.
- Showing data in a component: read the store in JSX; March tracks it for you.
- Persisting to localStorage or undo/redo: `persist` and `history` are built on `subscribe` already.

## How it works

`node` is the store or any nested object or array of it (`app`, `app.cart`, `app.cart.items`). `subscribe` registers
`fn` and returns a function that removes it.

`fn` is called **synchronously** after each write with an event:

- `{ path, op, value?, old?, args? }` for a single change, where `path` is the full dotted path from the store root
  (`"cart.items.2.qty"`), `op` is `"set"`, `"delete"` or an array operation (`"push"`, `"splice"`, …), and `value` / `old` are
  the new and previous values.
- `{ path, op: "batch", changes }` when several writes happened inside `batch(() => { … })`: one event after the
  batch holds all the changes that touch this node, in order.

It also fires when an **ancestor** of the node is replaced (assigning `app.cart = {...}` informs a listener on
`app.cart.items`), because the node's content changed. If the listener throws, the error is rethrown asynchronously and
other listeners are not affected. A write that sets the same value as before does not produce an event.

Listeners are not tied to a component; remove them yourself with the returned function.

## Parameters and returns

- `node`: a store node. A plain object that is not part of a store throws a `TypeError`.
- `fn`: `(event: StoreEvent) => void`.
- Returns `() => void`, the unsubscribe.

## Example

```tsx
import { store, subscribe } from "march/store";
import { onCleanup } from "march";

const app = store({ cart: { items: [] as { sku: string; qty: number }[] }, theme: "light" });

function CartAnalytics() {
  // Hears pushes, quantity edits and removals under app.cart, but not theme changes
  const off = subscribe(app.cart, (e) => {
    if (e.op === "batch") console.log("cart changed", e.changes.length, "times");
    else console.log("cart", e.op, e.path);
  });
  onCleanup(off);

  return <button on:click={() => app.cart.items.push({ sku: "tea", qty: 1 })}>Add</button>;
}
```

## Common mistakes

- Forgetting to unsubscribe in a component: the listener keeps running after the component is gone.
- Mutating the store inside the listener for the same node: it triggers itself; guard it or use `batch`.
- Expecting a payload that has the whole state: the event describes the change; read the store (or use `snapshot`) for the
  current state.
