`scrollManager` is the lifecycle handle of the scroll manager, the object behind `scroll()`. `scroll()` gives you the
position, lock, saved positions and scrollspy; the handle lets you check that the manager runs, read its options, or shut
it down and release its listeners and any scroll lock.

## When to use

- Reading position, locking, saving, spying: `scroll()`.
- Options: `configureScroll({ offset, keep, storageKey })`, which is `scrollManager.configure(...)`.
- Checking or stopping: `alive()`, `config()`, `dispose()`.

## Members

- `name`: `"scroll"`, the prefix of its events (`scroll:lock`, `scroll:unlock`, `scroll:restore`, `scroll:spy`).
- `get()`: the instance, created on first call. Reactive: bindings follow a re-created instance.
- `alive()`: whether an instance exists.
- `config()`: `storageKey` (`"m.scroll"`; `null` keeps positions in memory only), `offset` (64: room left for fixed
  headers by `to()` and `spy()`), `keep` (50 saved positions).
- `configure(partial)`: merges options and disposes a live instance; the next `get()` builds a new one. Position signals
  are rebuilt and read fresh values; an active lock is released.
- `dispose()`: removes the scroll, resize and spy listeners, and if the page was locked, restores `overflow` and padding
  and sets the lock count to zero.

## Example

```ts
import { scrollManager, configureScroll, scroll } from "march/managers";

// A 96 px fixed header: scrollspy and to() leave that much room; positions only live in memory.
configureScroll({ offset: 96, storageKey: null });

scroll().lock();
console.log(scroll().locked());        // true

scrollManager.dispose();               // e.g. when the app unmounts: unlocks the page
console.log(scrollManager.alive());    // false
```

## Common mistakes

- Changing `offset` with `configureScroll` while a dialog holds a lock: the lock is released by the re-configure and the
  dialog's own `release()` then does nothing harmful, but the page is no longer locked.
- Expecting saved positions to survive a new browser tab: they live in `sessionStorage`, which is per tab.
