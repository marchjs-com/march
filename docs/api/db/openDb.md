`openDb(name, options)` opens (or creates) a browser database and gives you a small, promise-based API over it: stores of
records, queries by key or index, transactions across stores, and **live queries** that a component reads like a signal
and that update on every change, including changes made in other tabs. It wraps IndexedDB, the browser's built-in
database, so the data survives reloads and can hold far more than `localStorage`. Without IndexedDB (tests, some private
windows) the same API runs against memory.

## When to use

- Lists of records the person creates and expects to find later, offline (notes, tasks, drafts, a local cache of server
  data): **openDb**.
- A few settings or a small preferences object: the store module's `persist` (localStorage) is simpler.
- Data that lives on a server and is fetched per page: a data-fetching helper, not a local database.
- Files and binary blobs: IndexedDB can hold them, but check size limits; keep a database of metadata and the blobs in a
  file store if they are large.

## How it works

`openDb` returns a `Db` immediately; every call waits for the database to finish opening, so you never `await` the open.
You describe the data in `options`:

```ts
{ version: 1, stores: { notes: { key: "id", autoIncrement: true, indexes: { byTag: { path: "tags", multi: true }, byDate: "updated" } } } }
```

- `version`: a whole number. **Raise it whenever `stores` changes** (new store, new index); the browser then runs the
  upgrade. Stores and indexes are only added, never removed or changed.
- `stores`: each store has `key` (a field of the record, an array of fields, or omitted: then you pass a key on `put`),
  `autoIncrement` (numbers generated for you) and `indexes`. An index is a field path (`"updated"`, `"user.name"`) or
  `{ path, unique?, multi? }`; `multi` indexes every item of an array field, so `byTag` finds a note by any of its tags.
- `upgrade({ db, tx, from, to })`: runs inside the version change for data migrations.
- `memory: true`: keep the data in memory only.

If the database cannot be opened (no IndexedDB, an error, or an older tab holding the previous version open) it silently falls back to memory; `await db.persistent()`
says which one you got.

`db.store<T>(name)` returns a `Store<T>` with these methods:

- Write: `put(value, key?)` (insert or replace, returns the key), `add` (only if the key is new, else rejects),
  `putMany(values)`, `update(key, fn)` (read, change and write in one transaction; return `undefined` from `fn` to delete),
  `delete(keyOrQuery)` (returns how many were removed), `clear()`.
- Read: `get(key)`, `getMany(keys)`, `find(query?)`, `first(query?)`, `count(query?)`, `keys(query?)`.
- Live: `live(query?)` and `liveOne(key)` return an accessor (`notes()`) with `loading()`, `error()` and `refresh()`. They
  load first, then reload whenever the store changes (this tab or another). Created inside a component, they stop with it.
- `on(fn)`: called with `{ store, type: "put" | "delete" | "clear", keys }` after each change; returns an unsubscribe.

A **query** is an object: `index` (an index name; default the store's key), `eq`, `gt`, `gte`, `lt`, `lte`, `prefix` (text
keys that start with it), `order` (`"asc"` or `"desc"`), `limit`, `offset`, and `filter(record)` for anything the keys
cannot express (applied after the key range, before `offset` and `limit`).

`db.tx(["a", "b"], async (t) => { … })` groups writes across stores: they are collected and written together after your
function returns, so either all land or none (if your function throws, none are written; the in-memory database undoes a
multi-write that fails halfway the same way). Inside, `t.a.get / put / delete / find` are available, and a read sees the
transaction's own earlier writes. `t.a.put(value)` returns the key, also for an `autoIncrement` store: the next number is
taken at once and written with `add`, so a record another tab stored under that number meanwhile makes the transaction
fail instead of being overwritten. The `on` events after the commit name the keys of the writes that were made.

`db.close()` closes the connection; `db.destroy()` deletes the database and its data. Other tabs are told about every
change through a `BroadcastChannel` named `march-db:<name>`, so live queries stay current across tabs.

## Example

```tsx
import { openDb } from "march/db";
import { For } from "march";

interface Note { id?: number; title: string; tags: string[]; updated: number }

const db = openDb("notes-app", {
  version: 1,
  stores: { notes: { key: "id", autoIncrement: true, indexes: { byTag: { path: "tags", multi: true }, byDate: "updated" } } },
});
const notes = db.store<Note>("notes");

function Notes() {
  // Reads like a signal: newest ten notes, refreshed after every change in any tab
  const recent = notes.live({ index: "byDate", order: "desc", limit: 10 });
  const add = () => notes.put({ title: "New note", tags: ["work"], updated: Date.now() });

  return (
    <section>
      <button on:click={add}>Add note</button>
      <p>{recent.loading() ? "Loading…" : `${recent().length} notes`}</p>
      <For each={recent()}>{(n) => <li>{n().title}</li>}</For>
    </section>
  );
}
```

## Common mistakes

- Changing `stores` without raising `version`: the browser does not run the upgrade, and the new store or index is missing.
- Calling `db.store("typo")`: it throws, because the name is not in `stores`.
- Expecting `tx` writes to reach the database before the function ends: they are stored together when it finishes (reads inside
  the function already see them, but other code and other tabs do not until then).
- Opening the same database in an old tab at a lower version while a newer tab upgrades: the older tab closes its
  connection and works again after a reload.
- Putting functions or DOM nodes in records: IndexedDB stores structured-cloneable data only.
