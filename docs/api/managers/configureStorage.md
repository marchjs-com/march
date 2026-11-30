`configureStorage` sets the key prefix, the data version and the migrations of March's storage manager. The manager
(`storage()`) gives one API over `localStorage`, `sessionStorage`, memory and IndexedDB. Every value is stored with a
version number and an optional expiry. If the browser blocks or fills a store, writes stay in memory and an error event is
reported instead of an exception. `persisted()` and the flags, scroll, session and sync managers store through it.

## When to use

- You ship a new data shape and need old saved values lifted to it: raise `version` and add a migration.
- Several apps share one origin and need separate key spaces: change `prefix`.
- You want the IndexedDB database to have a specific name: `dbName`.
- Reading and writing with the defaults needs no configuration.

## How it works

`configureStorage(config)` merges the options and disposes the live manager (its cross-tab listener is removed); the
next `storage()` call builds a new hub. Each stored value is wrapped as `{ v: version, d: data, e?: expiry }`. When a
value of an older version is read, the migrations for every version between it and the current one run in order, the
result is written back and returned. Stored data is not touched until it is read, or until you call `migrate()`.

## Parameters

- `config.prefix` — put before every key. Default `"m."`. Changing it hides values stored under the old prefix.
- `config.version` — the current data version, an integer. Default `1`.
- `config.migrations` — `Record<number, (value, key) => unknown>`. The function at key `n` turns a value stored at
  version `n - 1` into version `n`. It also receives the key, so one function can treat keys differently.
- `config.dbName` — name of the IndexedDB database. Default: the prefix plus `"db"`, so `"m.db"`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureStorage, storage, persisted } from "march/managers";

configureStorage({
  prefix: "shop.",
  version: 2,
  migrations: {
    // v1 stored { dark: true }; v2 stores { theme: "dark" | "light" }
    2: (value, key) => (key === "prefs" ? { theme: value.dark ? "dark" : "light" } : value),
  },
});

storage().local.set("token", "abc", { ttl: "1h" }); // expires in one hour
const theme = persisted("theme", "light"); // a signal kept in localStorage and synced across tabs
```

## Common mistakes

- Raising `version` without a migration for every step: values pass through unchanged.
- Changing `prefix` on a live app: users seem to lose their saved data.
- Reconfiguring after `persisted()`: the old signal still holds the old hub; create persisted signals after configuring.
