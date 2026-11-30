`deleteIdbFs(name)` permanently deletes the IndexedDB database behind `idbFs(name)`, with every file in it. Use it for
"Delete project", a reset button, or cleaning up after a test.

## When to use

- Removing a project the user created in the browser (after a confirmation).
- Starting a test or a demo from a clean slate.
- To empty a file system but keep it, remove its files with `fs.rm("/…", { recursive: true })` instead.

## How it works

It calls `indexedDB.deleteDatabase("march-fs:" + name)` and waits for it. If the browser has no IndexedDB it does nothing.
A database can only be deleted once every connection to it is closed. An open `idbFs(name)` lets go of its connection by
itself when the database is deleted (here or in another tab), so the call does not wait for it; from then on that object
works in memory only. Calling `close()` first is still tidy, and you should not use the old object afterwards. A name that never existed is not an error. The deletion cannot be undone and does not move
anything to a trash.

## Parameters

- `name` — the same name you gave `idbFs`.

Returns `Promise<void>`.

## Example

```ts
import { idbFs, deleteIdbFs } from "march/fs";

const project = idbFs("scratch");
await project.ready;
await project.writeFile("/a.txt", "temp");

// remove the whole project (an open idbFs lets go of the database itself; close() is tidy)
project.close();
await deleteIdbFs("scratch");

// a fresh object under the same name starts empty
const again = idbFs("scratch");
await again.ready;
console.log(await again.readdir("/")); // []
```

## Common mistakes

- Using the old `idbFs` object after deleting: it no longer has its database and works in memory only; open a new one.
- Forgetting the confirmation step in your UI; the data is gone for good.
- Passing the database name (`"march-fs:scratch"`): pass only `"scratch"`.
