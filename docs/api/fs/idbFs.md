`idbFs(name)` creates a file system that is kept in this browser's IndexedDB, so a project survives reloads and
restarts. It is the default home for a project in a browser IDE: no permission prompt, works offline, and shared by all
tabs of your site.

## When to use

- Persisting a project or documents inside the app: `idbFs("my-project")`.
- Several projects: one `name` each (`idbFs("blog")`, `idbFs("shop")`); remove one with `deleteIdbFs`.
- Files the user should also see on their disk: use `localFs(await pickFolder())`. For large files and speed, `opfsFs`
  is the alternative; for throwaway data, `memoryFs`.

## How it works

The data lives in a database named `march-fs:<name>` with one object store of nodes. On open, the **whole tree is read
into memory**, so reads and listings are instant; every write changes memory first and then the database, in order.
Opening is asynchronous: the object returned is usable right away because every method waits for `ready` (a promise you
can also `await`), but do `await fs.ready` before you rely on the content being loaded (for example before the first
`walk`).

- Other tabs using the same `name` hear about writes through a `BroadcastChannel` and reload the touched nodes; a
  `watch` callback in those tabs receives them marked `external: true`. The tab that wrote gets its own changes
  unmarked.
- `kind` is `"idb"`, `caps` are `{ persistent, writable: true, watch: "native" }`. Without IndexedDB (a private mode
  that blocks it, an old browser) it works in memory and `caps.persistent` is `false`. Failures of the database are logged
  with `console.error` and do not throw from the file operations.
- `close()` stops the channel and the database connection; call it when you are done with the project.

## Parameters

- `name` — the database name suffix. Different names are separate file systems.

Returns a `FileSystem` with extras: `ready: Promise<void>` and `close(): void`.

## Example

```ts
import { idbFs, readTextOr, writeText } from "march/fs";

const project = idbFs("notes");
await project.ready; // the saved tree is now in memory

// first visit: seed it; later visits: keep what the user wrote
if ((await readTextOr(project, "/hello.md")) === "") await writeText(project, "/hello.md", "# Hello");

// react to edits from other tabs
const stop = project.watch!("/", (changes) => {
  for (const c of changes) if (c.external) console.log("changed in another tab:", c.path);
});
// ... later
stop();
project.close();
```

## Common mistakes

- Opening the same `name` twice in one page and expecting them to share memory: each call loads its own copy.
- Using an `idbFs` object after `deleteIdbFs(name)`: it let go of its database and works in memory only; open a new one.
- Storing very large files here: everything is held in memory.
