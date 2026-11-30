`unwrap(node)` returns the plain object or array that sits **under** a store node: no proxy, no tracking, no change
events. Reading from it does not subscribe, and writing to it changes the data without telling anyone.

## When to use

- Handing data to code that must see a real object: `structuredClone`, `postMessage`, `JSON.stringify` of a very large
  tree, `Object.is` identity checks, a third-party library that chokes on proxies.
- Reading a big structure in a hot loop without paying the per-property tracking cost, where you do not want a
  subscription.
- Making a deep copy to keep (history, export): `snapshot(node)` returns a frozen copy and is usually safer.
- Anything that should react to changes: read through the store instead.

## How it works

Every store node is a `Proxy` over a plain object. `unwrap` asks the proxy for the target it wraps and returns that same
object (not a copy). A value that is not a store node (a number, a normal object, `null`) comes back unchanged.
Nested objects inside the returned plain object are plain too. The data stays shared with the store: if you mutate
what `unwrap` returned, the store's values change, but no binding is updated and no listener fires, so the screen can
disagree with the data until something else touches those fields.

## Parameters

- `s` (`T`): a store, a nested node of a store, or any value.

## Returns

`T`: the underlying plain object / array for a store node, the argument itself otherwise.

## Example

```tsx
import { store, unwrap } from "march";

const doc = store({ title: "Plan", blocks: [{ text: "Intro" }] });

// a structured clone cannot clone a Proxy; give it the plain object
const copy = structuredClone(unwrap(doc));
copy.blocks.push({ text: "Added to the copy only" });   // the store is untouched

// identity check against the plain data
unwrap(doc.blocks) === unwrap(doc).blocks;   // true
```

## Common mistakes

- Mutating the result and expecting the UI to update: write through the store.
- Reading through `unwrap` inside a binding and wondering why it never updates: it does not subscribe.
- Using it for a long-lived copy: it is the *same* object, not a clone; use `snapshot` or `structuredClone`.
