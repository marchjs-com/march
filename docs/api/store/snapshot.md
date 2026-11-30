`snapshot(node)` returns a plain, deeply frozen copy of a store node as it is right now. It is detached from the store:
later changes do not affect it, and nothing can change it. Use it when you need to keep, compare, send or save the state
at one moment.

## When to use

- Sending the state to a server, writing it to a file or logging it: `JSON.stringify(snapshot(app.form))`.
- Keeping "the value before editing" to compare with the current state or to restore it.
- Handing data to code that expects ordinary objects (a chart library, `postMessage`), not store proxies.
- A **live** read-only view: `readonly`. Undo and redo: `history` (it keeps its own copies).

## How it works

`snapshot` reads the node without tracking (so calling it inside a component or `derive` does not make that code depend
on the whole node), unwraps the store's proxies to the plain data, copies it with `structuredClone` and then freezes the
copy and everything inside it with `Object.freeze`. Because it is a deep copy, a snapshot of a large node costs time and
memory in proportion to its size: take it when you need it, not on every change.

- The result is plain data: no proxies, no tracking, no events. Reading it is not reactive.
- Writing to it throws in strict mode (modules) because it is frozen.
- `structuredClone` rules apply: dates, maps, sets, typed arrays and nested plain objects are copied correctly;
  **functions and class instances with methods cannot be cloned** and make `snapshot` throw a `DataCloneError`. Keep stores
  to data.

## Parameters and returns

- `node`: a store, a nested object or array of one (a plain value works too).
- Returns `Readonly<T>`: the frozen copy, typed as read-only.

## Example

```tsx
import { store, snapshot } from "march/store";
import { Button } from "march/ui";

const app = store({ form: { name: "Ada", tags: ["math"] } });

// The state when the page opened, to know whether anything changed
const original = snapshot(app.form);

function Footer() {
  const dirty = () => JSON.stringify(app.form) !== JSON.stringify(original);
  const save = async () => {
    // A plain copy for the network: not a proxy, and it cannot change while the request is being built
    await fetch("/api/profile", { method: "PUT", body: JSON.stringify(snapshot(app.form)) });
  };
  return <Button variant="primary" disabled={!dirty()} on:click={save}>Save</Button>;
}
```

## Common mistakes

- Expecting a snapshot to update: it never does; take a new one.
- Storing functions, DOM nodes or class instances in the store and then snapshotting it: they cannot be cloned.
- Taking a snapshot in a hot path (every keystroke) on a large store.
- Trying to modify the result: it is frozen; copy it with `structuredClone` if you need an editable draft.
