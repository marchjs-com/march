The storage manager gives the whole app one API over four places to keep data: `localStorage`, `sessionStorage`, plain
memory and IndexedDB. Every value is saved as JSON with a key prefix, an optional expiry and a data version, so you can
change the shape of stored data later without breaking users who still have the old shape on their device. `storage()`
returns the manager's hub, creating it on first call.

## When to use

- You want to remember something between visits: preferences, a draft, a token with a lifetime, a cache of server data.
- You want one code path for small values (`local`, `session`) and big ones (`idb`).
- For a single value that a component edits and the UI follows, use `persisted()` (a signal backed by this manager)
  instead of calling `get` and `set` yourself.
- For a user's writes that must reach the server later, use `sync()`; for server reads with caching, use `net`.

## How it works

`storage()` returns a hub with four areas: `local`, `session`, `memory` (a Map, lost on reload) and `idb`. Every area
has the same async API (`get`, `set`, `remove`, `keys`, `clear`). `local`, `session` and `memory` also have a
synchronous twin (`getSync`, `setSync`, `removeSync`, `keysSync`); IndexedDB can only be async. `hub.area("local")` is the
same as `hub.local`, handy when the area name comes from a variable.

Each stored value is wrapped as `{ v: version, d: data, e?: expiry }` and the key gets the configured `prefix` (default
`"m."`). On read, an expired value is deleted and the fallback returned; a value saved at an older version goes through
`migrations` one version at a time and is written back.

Storage never throws. If the browser blocks the store (private mode, quota full, a sandboxed iframe), the area switches to
memory for that session, the manager reports an `error` event, and `hub.persistent(area)` turns `false`. Without
IndexedDB, `idb` falls back to memory the same way. Writing `undefined` removes the key.

Events go to the `managers` channel with the topics `storage:set`, `storage:remove`, `storage:clear`, `storage:expire`,
`storage:migrate`, `storage:external` and `storage:error`; listen with `onManager("storage:*", fn)`.

## Returns

The `StorageHub`:

- `local`, `session`, `memory`: sync + async areas. `idb`: async only.
- `area(name)`: the area by name.
- `migrate(area = "local")`: lifts every stored value of that area to the current version now and resolves with how many
  moved (it normally happens lazily, one value at a time, on read).
- `persistent(area)`: `true` when the area is backed by the real browser store.
- `onExternal(fn)`: called when another tab changes a `localStorage` key of the app, with the key (prefix removed) and the
  new value (`undefined` when removed). Returns `off`; inside a component it is removed with the component.
- `dispose()`: removes the listener. Normally use `disposeStorage()`.

`set(key, value, { ttl })` takes `ttl` in milliseconds or as `"30s"`, `"5m"`, `"1h"`, `"1d"`.

## Example

```ts
import { storage, configureStorage } from "march/managers";

// Do this once, before the first storage() call: configure() restarts a live manager.
configureStorage({
  prefix: "notes.",
  version: 2,
  // version 2 added the "dense" setting; lift old values when they are read
  migrations: { 2: (value, key) => (key === "prefs" ? { ...(value as object), dense: false } : value) },
});

const s = storage();
s.local.setSync("prefs", { theme: "dark", dense: true });
const prefs = s.local.getSync<{ theme: string }>("prefs", { theme: "light" });

s.session.setSync("otp-sent", true, { ttl: "5m" }); // gone after five minutes
await s.idb.set("draft:42", { title: "Hi", body: "big text" }); // large data goes to IndexedDB
const draft = await s.idb.get("draft:42");

const off = s.onExternal((key) => console.log("changed in another tab:", key));
```

## Common mistakes

- Calling `configureStorage` after the first `storage()` works but restarts the manager: references to the old hub stop
  following it, so configure early.
- Reading IndexedDB with a `Sync` method: `idb` has no sync API; `await s.idb.get(...)`.
- Storing functions, DOM nodes or class instances: values go through JSON, so they come back as plain data.
- Expecting `onExternal` for `sessionStorage` or `idb`: only `localStorage` fires the browser's `storage` event.
- Putting secrets in storage: anything here is readable by every script on the page.
