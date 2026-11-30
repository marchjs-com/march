`storeLog(node)` returns the recent change history of a store as an array: which path was written, with which operation,
the new and the old value. It is a debugging aid for answering "who changed this, and when?", and it exists only in
development.

## When to use

- Finding out why a value changed unexpectedly, or in what order writes happened: read `storeLog(app)` in the console.
- A debug panel or a test that asserts which changes a user action caused.
- Reacting to changes in production code: `subscribe` or `on`; the log is not a production API and is empty there.
- Undo/redo: `history`.

## How it works

When a store is created in development mode (March's DEV flag is on and `__MARCH_DEV__` is not set to `false`), its
root keeps a log. Every change event the store emits is also pushed to the log in order, whether or not anyone listens.
When the log reaches 2000 entries the oldest ones are cut so that about the last 1000 remain. In production builds the
store has no log and `storeLog` returns an empty array.

Every entry is a `Change`: `{ path, op, value?, old?, args? }`.

- `path`: the full dotted path from the store root, for example `"cart.items.2.qty"`.
- `op`: `"set"`, `"delete"`, or an array operation (`"push"`, `"splice"`, `"sort"`…).
- `value` / `old`: new and previous value (for array operations `value` is the added items or the result).
- Writes inside `batch(…)` are logged as the individual changes, not as one batch entry.

The log belongs to the whole store: passing `app` or `app.cart` returns the same log, with every path from the root. The
returned array is the live log, typed `readonly Change[]`: copy it (`[...storeLog(app)]`) if you want to keep a fixed list,
and do not mutate it. A plain object that is not a store throws a `TypeError`.

## Parameters and returns

- `node`: a store or a nested node of it.
- Returns `readonly Change[]`.

## Example

```tsx
import { store, storeLog } from "march/store";

const app = store({ cart: { items: [] as { sku: string; qty: number }[] }, theme: "light" });

function DebugPanel() {
  const show = () => {
    // The last ten changes, newest last
    console.table(storeLog(app).slice(-10).map((c) => ({ path: c.path, op: c.op, value: JSON.stringify(c.value) })));
  };
  return (
    <div>
      <button on:click={() => app.cart.items.push({ sku: "tea", qty: 1 })}>Add</button>
      <button on:click={() => { app.theme = "dark"; }}>Dark</button>
      <button on:click={show}>Log changes</button>
    </div>
  );
}
```

## Common mistakes

- Using it in production logic: it is empty there.
- Expecting it to be reactive: reading it does not subscribe you; use `subscribe` to be told.
- Holding the returned array across many changes and expecting it to stay put: it is the live log and can be trimmed.
