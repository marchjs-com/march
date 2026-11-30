`onInvalidate(fn)` lets another layer hear about `net.invalidate(prefix)`. When any `Net` invalidates a category or key
prefix (directly, or through an `invalidates: [...]` option after a successful write), every function registered here is
called with that prefix. March's own `Api` uses it to refetch the `march/data` queries that belong to the invalidated
category. It is a building block for libraries that cache above the network, not something an app usually needs.

## When to use

- You keep your own cache or store (IndexedDB, a derived list) that should drop entries when a write succeeds.
- You build another data layer on top of `net` and want it to respond to the same `invalidates` rules.
- In an app, prefer `invalidates: ["users"]` on the writing call, and `net.invalidate("users")` for manual cases.

## Parameters and returns

- `fn` — `(prefix: string) => void`, called synchronously for each `invalidate` call, after the `net.store` cache entries
  that match were removed.
- Returns a function that unregisters `fn`.

The registry is global, shared by every `Net` instance: the prefix tells you the category or key start, not which `Net`
issued it. Registering the same function twice is a no-op (it is stored in a `Set`).

## Example

```ts
import { onInvalidate, net } from "march/net";

// Keep a local search index in step with server writes
const stop = onInvalidate((prefix) => {
  if (prefix === "documents" || prefix.startsWith("documents:")) searchIndex.clear();
});

await net.post("/api/documents", { title: "Plan" }, { invalidates: ["documents"] });   // index cleared after success

// when the feature is torn down
stop();
```

## Common mistakes

- Registering inside a component without unregistering: the function stays for the life of the page. Call the returned
  function from `onCleanup`.
- Assuming the callback receives the changed data: it only gets the prefix; refetch what you need.
- Throwing in `fn`: the error propagates out of `net.invalidate()`; catch inside the callback.
