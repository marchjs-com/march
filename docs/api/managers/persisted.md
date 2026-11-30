`persisted(key, initial, opts?)` creates a signal whose value survives a page reload. It reads the stored value when it is
created, writes the browser storage every time you set it, and (for `localStorage`) follows changes made in other tabs.
Use it for small settings that the user expects to stay: a theme, a sidebar width, a "dense" toggle.

## When to use

- A preference or small piece of UI state that should outlive the tab: `persisted("theme", "light")`.
- Per-tab state that should reset when the tab closes: `{ area: "session" }`.
- Big data, records, files or anything needing async storage: use `storage().area("idb")`.
- Plain state with no persistence: `let $x = ...` as usual.

## Parameters

- `key`: the name under which the value is stored. The manager's `prefix` (default `"m."`) is added in front.
- `initial`: used when nothing is stored (or the stored value expired). It is not written until the first `set`.
- `opts.area`: `"local"` (default) or `"session"`.
- `opts.ttl`: expire the stored value after this many ms or `"30s"`, `"5m"`, `"1d"`. The clock restarts on each write.

## Returns

A normal March `Signal<T>`: call it to read, `.set(v)` or `.update(fn)` to write. Both write functions also save to
storage. Values go through JSON, so keep them to plain data (strings, numbers, booleans, arrays, plain objects), and
the manager's `version` and `migrations` apply.

## How it works

Only `"local"` listens to the browser's `storage` event: when another tab changes or removes the key, this signal updates
too (a removed key resets it to `initial`). `"session"` is private to the tab, so it has nothing to follow. If storage is
blocked or full the value simply stays in memory and the storage manager reports an `error` event; nothing throws.

## Example

```tsx
import { persisted } from "march/managers";

// Created once at module level, shared by every component that imports it.
export const theme = persisted<"light" | "dark">("theme", "light");

export function ThemeToggle() {
  return (
    <button on:click={() => theme.set(theme() === "light" ? "dark" : "light")}>
      Theme: {theme()}
    </button>
  );
}
```

## Common mistakes

- Creating the same `persisted` key twice in different places: each call makes its own signal, so they only meet through
  storage events (and only for `"local"`). Create it once and export it.
- Mutating an object in place (`prefs().dense = true`): set a new object so the write happens.
- Storing secrets: `localStorage` is readable by any script on the page.
