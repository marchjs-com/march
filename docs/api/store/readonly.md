`readonly(node)` returns a view of a store node that can be read (and tracked, as usual) but not written: any assignment
or `delete` through it throws a `TypeError`. Hand it to code that should only display or inspect data.

## When to use

- Exposing state from a module or a component to code that must not change it: export `readonly(app.settings)` and keep
  the writable store private.
- Passing a store to a child component or a plugin that should only read.
- A frozen copy that never changes: `snapshot`. `readonly` is a live view, so reads still see later changes made through
  the original.

## How it works

`readonly(node)` wraps the node in a `Proxy`:

- **Reads** go to the real store node, so they are tracked: a component that reads `view.count` re-renders when the owner
  changes `count`. Nested store objects and arrays come back as read-only views too, so `view.cart.items[0].qty = 1`
  throws as well.
- **Writes** (`view.x = 1`) and **deletes** (`delete view.x`) throw `TypeError: March: store is read-only here (tried to
  set "x")`.
- Array mutators (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) throw a
  `TypeError` too when called on an array of the view, since they would write through to the store; call them on the
  original store.
- The same node always gives the same view object (a cache keyed by the underlying object), so `readonly(a) === readonly(a)`.

It is a guard against mistakes inside your own code, not a security boundary: whoever holds the original store can still
write, and the view reads straight through to it.

## Parameters and returns

- `node`: a store, or a nested object or array of one.
- Returns `Readonly<T>`: the same shape, typed with read-only properties, so TypeScript rejects writes at compile time too.

## Example

```tsx
import { store, readonly } from "march/store";

const state = store({ user: { name: "Ada", roles: ["admin"] }, count: 0 });

// The module keeps `state` private and exports only a read-only view
export const view = readonly(state);
export const increment = () => { state.count++; };

function Counter() {
  // Reads are reactive; this updates when increment() runs
  return <button on:click={increment}>Clicked {view.count} times</button>;
}

// view.count = 5;           // compile error, and TypeError at runtime
```

## Common mistakes

- Treating it as a copy: it is live. Use `snapshot` for a frozen copy.
- Calling an array mutator on the view (`view.list.sort()` sorts in place): it throws; copy first (`[...view.list].sort()`)
  or call it on the original store.
- Calling `readonly` on a plain object that is not part of a store: it is wrapped, but there is no reactivity to read.
