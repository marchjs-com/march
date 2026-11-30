`deleteIdbFs(name)` permanently deletes the IndexedDB database behind `idbFs(name)`, with every file in it. Use it for
"Delete project", a reset button, or cleaning up after a test.

## When to use

- Removing a project the user created in the browser (after a confirmation).
- Starting a test or a demo from a clean slate.
- To empty a file system but keep it, remove its files with `fs.rm("/…", { recursive: true })` instead.

## How it works

It calls `indexedDB.deleteDatabase("march-fs:" + name)` and waits for it. If the browser has no IndexedDB it does nothing.
A database can only be deleted once every connection to it is closed, so call `close()` on every `idbFs(name)` object
(in this tab) first; otherwise the promise stays pending until they close. Other tabs that still have the project open
also hold the delete back. A name that never existed is not an error. The deletion cannot be undone and does not move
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

// remove the whole project: close first, then delete
project.close();
await deleteIdbFs("scratch");

// a fresh object under the same name starts empty
const again = idbFs("scratch");
await again.ready;
console.log(await again.readdir("/")); // []
```

## Common mistakes

- Deleting while the project is open: the call hangs until it is closed.
- Forgetting the confirmation step in your UI; the data is gone for good.
- Passing the database name (`"march-fs:scratch"`): pass only `"scratch"`.
