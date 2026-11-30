`_resetVaults()` makes `createVault` forget the vault objects it has handed out. The next `createVault({ name })` builds
a new vault object. It is a test helper: the underscore means it is not part of the app API.

## When to use

- In tests, between cases, so one test's unlocked vault (and its auto-lock timer and tab channel) does not leak into the
  next. Combine it with `createVault({ memory: true })`, which keeps the data in memory as well.
- Never in app code. To delete a vault's data, use `vault.reset()`; to lock it, `vault.lock()`.

## How it works

`createVault` keeps a table of vaults by name, so two calls with the same name return the same object. `_resetVaults`
only clears that table. It does **not** lock, close or delete anything: the old vault object keeps working and its
data on disk is untouched. A new `createVault` with the same name opens the same stored data again, but starts locked
unless the keys arrive from another tab.

## Example

```ts
import { afterEach, test, expect } from "vitest";
import { createVault, _resetVaults } from "march/vault";

afterEach(() => _resetVaults());

test("a new vault starts as new", () => {
  const vault = createVault({ name: "t", memory: true, iterations: 1000 });
  expect(vault.state()).toBe("loading"); // becomes "new" after the first read of the store
});
```

## Common mistakes

- Calling it in production hoping to log out: it keeps the keys alive in the old object; use `vault.lock()`.
- Expecting it to erase data: that is `vault.reset()`.
