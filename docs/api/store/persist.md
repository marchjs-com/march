`persist(node, key, options?)` keeps a store node in the browser's `localStorage`: it loads what was saved last time right
away and saves the node again, a moment after every change. Use it for settings, preferences, drafts and a cart that
should survive a page reload.

## When to use

- Small state that must outlive the page (theme, language, filters, a draft): **persist**.
- Large or structured data you query (notes, orders, offline records): `march/db` (`openDb`), which uses IndexedDB.
- State that belongs in the address bar so links can share it: the router's query helpers.
- Undo/redo inside a session: `history`.

## How it works

On the call, `persist` reads `key` from storage and, if something is there, **deep-merges** the parsed JSON into the node
with `patch` (nested objects are merged key by key; arrays and other values replace the current ones). So the node's own
defaults stay for keys the saved data does not have, which makes it safe to add new settings in a later release.

Then it subscribes to the node. Every change schedules a save: after `delay` ms (default **200**) without further
changes, the whole node is written with `JSON.stringify` under `key`. Changes in quick succession (typing in a field) are
collapsed into one write. The first save happens on the first change, not at the call: if the person changes nothing,
nothing is written.

- It returns a function: call it to stop saving and cancel a pending write. The saved value stays in storage.
- Errors are swallowed: unreadable or invalid JSON means the node keeps its defaults; a full or blocked storage (private
  mode, quota) means the write is skipped silently.
- Only JSON data survives: `Date` objects come back as strings, `undefined` and functions are dropped, `Map` and `Set`
  become `{}`.
- Persist the **part** you need (`app.prefs`), not the whole store: sessions, caches and transient UI state do not belong
  in storage.
- Storage is per origin and per key; use a distinct, versioned key (`"myapp:prefs:v2"`) if the shape may change
  incompatibly.

## Parameters and returns

- `node`: a store node (a nested object or array of a store, or the store).
- `key`: the storage key.
- `options.storage`: any object with the `Storage` interface (default `localStorage`; pass `sessionStorage` to keep it per
  tab).
- `options.delay`: save debounce in milliseconds (default 200).
- Returns `() => void`, the stop function.

## Example

```tsx
import { store, persist } from "march/store";

const app = store({ prefs: { theme: "light", compact: false, recent: [] as string[] } });

// Load the saved prefs now, save them 200 ms after each change
persist(app.prefs, "myapp:prefs:v1");

function ThemeToggle() {
  return (
    <button on:click={() => { app.prefs.theme = app.prefs.theme === "light" ? "dark" : "light"; }}>
      Theme: {app.prefs.theme}
    </button>
  );
}
```

## Common mistakes

- Persisting secrets or tokens: `localStorage` is readable by any script on the page.
- Calling `persist` twice on the same node and key: both would save and fight; call it once.
- Expecting other tabs to update: persist loads once, at the call; listen to the `storage` event if tabs must stay in sync.
- Storing class instances, dates or maps and expecting them back unchanged.
