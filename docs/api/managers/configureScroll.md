`configureScroll` sets where the scroll manager keeps saved positions and how much room it leaves for a fixed header.
The manager (`scroll()`) gives you the page's scroll position and direction as signals, a counted scroll lock that
does not make the page jump, saved positions you can come back to (after going back, switching tabs), `to()` for
scrolling to an element, and `spy()` which tells you which section the reader is in.

## When to use

- Your header is not 64 px tall: `offset` makes `to()` and `spy()` leave the right amount of space.
- Saved positions should stay in memory only, or under another key (`storageKey: null`, or a name of your own).
- Reading `y()`, locking scroll or using `spy()` with the defaults needs no configuration.

## How it works

`configureScroll(config)` merges the options and disposes the live manager: listeners are removed, the page scroll is
unlocked and positions saved only in memory are lost. The next `scroll()` call builds a new instance. Positions saved
with `save(key)` go to `sessionStorage` under `storageKey` (default key: the current path and query), so they survive a
reload of the tab but not a new tab. Listening starts on the first read, so an app that never reads `y()` pays nothing.
Locks are counted: two `lock()` calls need two releases.

## Parameters

- `config.storageKey` — the `sessionStorage` key for saved positions; `null` keeps them in memory only. Default
  `"m.scroll"`.
- `config.offset` — px of fixed header that `to()` and `spy()` leave free at the top. Default `64`.
- `config.keep` — saved positions kept; the oldest are dropped. Default `50`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureScroll, scroll } from "march/managers";

// A 80 px sticky header
configureScroll({ offset: 80 });

const spy = scroll().spy(["#intro", "#api", "#faq"]);
const current = () => spy.active(); // the id of the section being read

// Remember the list position before opening a detail page, restore it on return
scroll().save("inbox");
// … later
scroll().restore("inbox");
```

## Common mistakes

- Reconfiguring while a dialog holds a lock: the lock is released and the page scrolls behind it.
- Forgetting `release()` after `lock()`: the page stays frozen.
