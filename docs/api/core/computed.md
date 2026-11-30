`computed(fn)` makes a value that is worked out from other signals and kept up to date by March. Think of a spreadsheet
cell with a formula: `C1 = A1 + B1`. You write the formula once; whenever `A1` or `B1` changes, `C1` is right again, and
nothing recalculates until someone reads it. In a component you rarely call `computed` yourself: a `const` that reads a
`$` signal (`const $double = $count * 2`) is compiled into one.

## The mental model

March has three kinds of reactive things:

- a **signal** holds a value you write (`signal(0)`, or `let $count = 0` in a component);
- a **computed** holds a value derived from signals, read-only;
- an **effect** runs code when signals change (see `effect`).

A computed does two jobs. It *caches*: reading it twice runs the formula once. And it *tracks*: while the formula runs,
every signal or computed it reads is recorded as a dependency. When any dependency changes, the computed is marked
stale; the formula runs again the next time someone reads it, not before. A computed that nobody reads never runs.

## When to use

- A value that depends on signals and is used in several places (a total, a filtered list, a "can submit" flag):
  **computed**, so the work is done once.
- A one-off expression in JSX (`{$count * 2}`): no computed needed; the template already updates that part by itself.
- A side effect (write to the DOM, send a request, log): use **effect**, not a computed. A computed must be a pure
  calculation; writing a signal inside it prints a development warning.
- A value you set by hand: a **signal**.

## Parameters

- `fn(prev)` — the formula. It receives the previous result (`undefined` the first time), which lets you build values
  that depend on the last one. Read signals inside it; reads after an `await` are not tracked.
- `opts.equals` — how to decide "no change". Default: `Object.is`. Pass a function `(a, b) => boolean` to treat two
  values as equal (for example two arrays with the same items), or `false` to treat every result as a change.

## Returns

A read-only accessor `() => T`. Call it to read: `total()`. It also has `.peek()`, which reads the current value without
subscribing the caller.

## How it works

- **Lazy and cached.** `computed` runs nothing at creation. The first read runs `fn`; later reads return the cached
  value until a dependency changes.
- **Glitch-free.** When several signals change inside a `batch`, each computed recalculates at most once, and an effect
  that depends on it sees only consistent values.
- **Stops early.** If a dependency changes but the new result is equal (by `equals`), nothing that depends on the
  computed re-runs.
- **Owned.** A computed created inside a component, effect or `createRoot` is disposed with it; a computed created
  outside any owner lives as long as the page.
- **Dynamic dependencies.** Dependencies are re-collected on every run, so `$flag() ? a() : b()` depends on only the
  branch it took.

## Example

```tsx
import { signal, computed, effect } from "march";

const items = signal([{ name: "Tea", price: 3 }, { name: "Cake", price: 5 }]);
const total = computed(() => items().reduce((sum, i) => sum + i.price, 0));

effect(() => console.log("Total:", total())); // Total: 8
items.update((list) => [...list, { name: "Jam", price: 4 }]); // Total: 12
```

In a component the same idea looks like this:

```tsx
export function Cart() {
  let $items = [{ name: "Tea", price: 3 }];
  const $total = $items.reduce((s, i) => s + i.price, 0); // compiled into a computed
  return <p>Total: {$total}</p>;
}
```

## Common mistakes

- Writing a signal inside a computed (`other.set(...)`): it is a development warning. Derive with the formula instead,
  or use an effect.
- Mutating an array or object in place and expecting a change: signals compare by `Object.is`. Write a new array
  (`items.set([...items(), x])`) or use `equals: false`.
- Reading signals after an `await` inside `fn`: those reads are not tracked. Read them before the first `await`.
- Using a computed for a side effect (fetch, DOM writes): it may never run, or run more or less often than you expect.
