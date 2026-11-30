`derive(fn)` makes a value that is calculated from store data (or any signals) and recalculated only when what it read
changes. It is March's computed value under a name that fits the store module: "the cart total is derived from the
cart items".

## When to use

- A number, list or flag computed from the store that several places show: `derive` it once and read it everywhere
  (`const total = derive(...)`, then `total()`).
- A value used in one place only: write the expression inline in JSX; it is already fine-grained there.
- A side effect when something changes (save, log, fetch): that is an effect or `on(store, path, fn)`, not a
  derived value.
- Reacting to the store from non-reactive code (a listener, an analytics call): `subscribe` or `on`.

## How it works

`derive(fn)` returns a function. The first time you call it, `fn` runs and every store path and signal it read is
remembered as a dependency. Later reads return the stored result without running `fn` again until one of those
dependencies changes. Components or effects that read the derived value are then updated, and only they. Because
store reads are tracked per path (`app.cart.items.length` depends on the array's length, not on `app.user.name`),
unrelated writes leave it alone.

- `fn` must be a pure calculation: no writes to the store inside it, and no side effects.
- The result is cached; if two components read it, `fn` runs once per change, not once per reader.
- The return value is a read-only accessor: call it, do not assign to it.
- Types: `derive<T>(fn: () => T): () => T`.

## Parameters and returns

- `fn`: the calculation. Read store values and signals inside it; they become its dependencies.
- Returns `() => T`, the derived accessor.

## Example

```tsx
import { store, derive } from "march/store";

interface Item { id: number; name: string; price: number; qty: number }

const app = store({ cart: { items: [] as Item[] }, user: { name: "Ada" } });

// Recalculated only when an item, a price or a quantity changes, not when the user name does
const total = derive(() => app.cart.items.reduce((sum, it) => sum + it.price * it.qty, 0));
const count = derive(() => app.cart.items.length);

function CartBadge() {
  return (
    <p>
      {count()} items, {total().toFixed(2)} in total
      <button on:click={() => app.cart.items.push({ id: Date.now(), name: "Tea", price: 4.5, qty: 1 })}>Add tea</button>
    </p>
  );
}
```

## Common mistakes

- Forgetting to call it: `total` is a function; write `total()`.
- Writing to the store inside `fn`: it makes the value depend on its own change. Compute, do not mutate.
- Keeping a copy of a store object in a plain variable and reading that inside `fn`: the read is not tracked; read through
  the store.
