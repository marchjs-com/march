`disposeStorage()` stops the storage manager's listening: it removes the `storage` event listener that reports changes
made in other tabs and forgets every callback registered with `onExternal`. The stored data itself is untouched.

## When to use

- In tests, to reset the cross-tab listeners between cases. (It does not erase data: call `localStorage.clear()` yourself
  when you need empty storage.)
- When your app unmounts a section whose signals should no longer follow other tabs.
- To apply a new `prefix`, `version` or `migrations`, use `configureStorage(...)`; it disposes for you.

## How it works

`storage()` returns a hub over the `local`, `session`, `memory` and `idb` areas. The hub is a lazily created singleton
made by `defineManager`. Disposing removes the window `storage` listener, clears the set of `onExternal` callbacks,
forgets the instance and emits `storage:dispose` on the `managers` channel.

Values in `localStorage`, `sessionStorage` and IndexedDB stay where they are, so the next `storage()` call reads the same
data again (with the same prefix and migrations). What is lost is whatever lived only in memory: the `memory` area, and
the copies kept in memory for a browser store that was blocked or full.

Signals made by `persisted()` keep working as signals and keep writing to storage, but they follow other tabs through
`onExternal`, so after a dispose they stop following. Create them again (or reload) if you need that back.

## Returns

`void`.

## Example

```ts
import { storage, persisted, configureStorage, disposeStorage } from "march/managers";

configureStorage({ prefix: "shop.", version: 2 });
const theme = persisted("theme", "light"); // follows other tabs
storage().local.setSync("seen", true);

// tear down: no more cross-tab callbacks, the data stays in localStorage
disposeStorage();
storage().local.getSync("seen"); // true: a new instance reads the same data
```

## Common mistakes

- Thinking dispose clears saved data. Use `storage().area("local").clear()` for that.
- Keeping an old `persisted()` signal and expecting it to follow other tabs after a dispose.
