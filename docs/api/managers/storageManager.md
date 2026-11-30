`storageManager` is the handle on the storage manager itself, not on the data. `storage()`, `configureStorage()` and
`disposeStorage()` are thin shortcuts over it. Every March manager is built the same way (a lazily created singleton with
a global config), so `storageManager` has the same small surface as `viewportManager`, `syncManager` and the others.

## When to use

- You want to know whether storage has been started (`alive()`) without starting it.
- You want to read the current options (`config()`).
- You need the hub in code that should track a restart: `get()` reads a version signal, so an effect or binding that
  calls `storageManager.get()` runs again after `configure()` or `dispose()`.
- For everyday reads and writes, use `storage()`; for a persisted signal, `persisted()`.

## How it works

The manager keeps a config (defaults: `prefix: "m."`, `version: 1`, `migrations: {}`, `dbName: null`) and at most one
live hub. `get()` creates the hub on first call, in its own reactive root, so it survives the component that first asked
for it. `configure(partial)` merges the options and disposes the live hub; the next `get()` builds a new one with the new
options. `dispose()` removes the hub's listener and forgets it. Each start and dispose is reported as a `storage:start`
or `storage:dispose` event on the `managers` channel.

## Returns

An object with:

- `name`: `"storage"`.
- `get()`: the hub (creates it when needed).
- `alive()`: `true` while a hub exists.
- `configure(partial)`: merge options; restarts a live hub.
- `config()`: the current options.
- `dispose()`: shut it down.

## Example

```ts
import { storageManager, storage } from "march/managers";

// Switch to a per-user prefix after sign-in; the next storage() call gets a fresh hub.
function onSignIn(userId: string): void {
  storageManager.configure({ prefix: `app.${userId}.` });
}

console.log(storageManager.alive());          // false until something calls storage()
console.log(storage().persistent("local"));   // true when localStorage works
console.log(storageManager.config().prefix);  // "app.<id>."
```

## Common mistakes

- Holding on to `storage()` in a module-level constant: after `configure()` that constant still points at the disposed
  hub. Call `storage()` where you use it.
- Expecting `configure()` to move already-stored data to a new prefix: it only changes where later reads and writes look.
