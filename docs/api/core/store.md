`store(initial)` turns a plain object or array into a **reactive object** you use like any other: read `cart.total`,
assign `cart.total = 5`, call `cart.items.push(x)`. March watches every property separately, so a binding that reads
`cart.items[2].qty` re-runs only when that one field changes. It is the right tool for state shaped like a record or
a list (a form, a cart, a document), where one signal holding the whole thing would wake everything on every edit.

## When to use

- Nested state with many fields that change independently: a settings object, the rows of a table, a draft.
- Arrays you want to edit in place (`push`, `splice`, `sort`) with fine-grained updates.
- State you want to observe from outside the UI: `subscribe`, `on`, `history` (undo/redo), `persist` and `snapshot`
  all work on store nodes.
- One simple value (a counter, a flag): `let $x = 0` / `signal`.
- Class instances, Maps, Sets, Dates, DOM nodes: they are not wrapped; keep them in a signal or replace the whole value.

## How it works

`store` wraps the object in a `Proxy`. It **uses the object you pass** (the proxy writes into it; it does not copy),
so keep no other reference to it and mutate only through the store. Nested plain objects and arrays are wrapped lazily
the first time you read them, and they share the root store's change log.

- **Reading** `s.a.b` inside a binding, `computed` or `effect` subscribes to exactly the properties on the path
  (`a`, then `b`). Iterating (`for…in`, `Object.keys`, `map`, `length`) subscribes to the node's *shape*: it re-runs
  when keys are added or removed or the array changes length or order.
- **Writing** `s.a.b = v` updates the observers of `b` only. Setting the same value (`===`) does nothing. Array methods
  (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) run as one batch and notify
  once. `delete s.x` works and notifies.
- **Values you write** are stored raw: assigning a store node into another place keeps the plain object.
- **Events.** Every change is also reported to `subscribe(node, fn)` / `on(node, "path.*", fn)` listeners as
  `{ path, op, value, old }`; inside `batch` they arrive together after it ends.
- Only plain objects and arrays are wrapped; anything else is stored and returned as is, and changes *inside* it (a
  `Map.set`) are not seen.
- In development a change log of the last 1000 changes is kept (`storeLog`).

## Parameters

- `initial` (`T extends object`): a plain object (`{}` or `Object.create(null)`) or an array. Anything else (a class
  instance, a number) throws a `TypeError`.

## Returns

The same-typed reactive proxy, `T`. TypeScript sees your original type, so there is nothing new to learn.

## Example

```tsx
import { store, patch, For } from "march";

const cart = store({
  coupon: "",
  items: [{ id: 1, name: "Tea", qty: 1 }],
});

function Cart() {
  return <section>
    <p>{cart.items.length} items</p>
    <For each={cart.items} key="id">
      {(item) => (
        <div>
          {item().name}
          <button on:click={() => { cart.items.find((i) => i.id === item().id)!.qty++; }}>+</button>
        </div>
      )}
    </For>
    <button on:click={() => cart.items.push({ id: Date.now(), name: "Cake", qty: 1 })}>Add cake</button>
    <button on:click={() => patch(cart, { coupon: "SPRING" })}>Coupon</button>
  </section>;
}
```

## Common mistakes

- Keeping the original object and editing it: `const raw = { n: 0 }; const s = store(raw); raw.n = 1` changes the data
  but nobody is told. Always write through `s`.
- Destructuring early (`const { qty } = cart.items[0]`) copies the number; read `cart.items[0].qty` where it is shown.
- Replacing the whole store variable (`cart = store(...)`): bindings still watch the old one. Change its fields, or
  use `patch`.
- Putting a `Map`, `Set` or class instance inside and mutating it: no notification. Replace it with a new one.
