`recallFolder(key)` returns a folder handle that was stored earlier with `rememberFolder(key, handle)`, or `null` when
nothing is stored. Together they let an editor reopen the folder the user was working on without making them pick it
again.

## When to use

- On app start: offer "Reopen last project" when `recallFolder("last-project")` is not `null`.
- A list of recent folders: store each under its own key.
- Always follow it with `folderPermission`: the handle is remembered, the permission to use it is not.

## How it works

Handles cannot be turned into text, but the browser can store them structured-clone style in IndexedDB. March keeps them in
a database named `march-fs:handles` (one store, `key` to handle). `recallFolder` reads that key and returns the handle,
or `null` when the key is missing or the browser has no IndexedDB. The handle is only a reference: the folder may have
been moved or deleted since, in which case later reads reject with `ENOENT`. Data is per origin and per browser profile,
and disappears when the user clears site data. To forget a folder call `rememberFolder(key, null)`.

## Parameters

- `key` — the name you used with `rememberFolder`.

Returns `Promise<DirHandle | null>`.

## Example

```ts
import { pickFolder, rememberFolder, recallFolder, folderPermission, localFs } from "march/fs";

// when the user opens a folder: keep it for next time
export async function openNew() {
  const handle = await pickFolder({ id: "ide" });
  await rememberFolder("last-project", handle);
  return localFs(handle);
}

// on the next visit
export async function reopenLast() {
  const handle = await recallFolder("last-project");
  if (!handle) return null;                                            // nothing remembered
  if ((await folderPermission(handle, "readwrite", true)) !== "granted") return null; // call from a click
  return localFs(handle);
}
```

## Common mistakes

- Using the handle without `folderPermission`: reads and writes may reject with `EACCES`.
- Expecting the key to hold a path or the folder's name: it holds the live handle.
- Forgetting `rememberFolder(key, null)` when the user closes the project, so a stale entry is offered next time.
