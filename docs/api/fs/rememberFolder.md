`rememberFolder` saves a folder the user picked from their disk so that your app can open it again on the next visit
without asking them to pick it again. The browser lets a page edit a real folder only through a handle it got from
`pickFolder()` (the File System Access picker). A handle is lost when the page is reloaded unless you store it;
`rememberFolder` stores one in IndexedDB under a key you choose, and `recallFolder` reads it back.

## When to use

- An editor, notes app or IDE that works on a folder of the user's computer and should reopen it after a reload:
  **rememberFolder** after `pickFolder()`, **recallFolder** at start-up.
- To forget a folder ("Close folder", "Sign out"): `rememberFolder(key, null)`.
- A project kept inside the browser (no folder on the disk) does not need it: use `idbFs(name)` or `opfsFs()`.

## How it works

The browser lets a handle be stored in IndexedDB and keeps it valid across visits, but it does **not** keep the
permission: after a reload the handle still exists and the permission is usually `"prompt"` again. So the full flow
is: recall the handle, check `folderPermission(handle)`, and if it is `"prompt"` show your own button ("Reopen
my-project") whose click calls `folderPermission(handle, "readwrite", true)`. Browsers show the permission dialog only
after a user gesture.

The store is one IndexedDB database (`march-fs:handles`); every key is one entry. Calling `rememberFolder` with the same
key replaces the old handle.

## Parameters

- `key` — a name of your choosing, for example `"last-project"` or `` `project:${id}` ``.
- `handle` — the `DirHandle` returned by `pickFolder()`, or `null` to delete the entry.

Returns a promise that resolves when the entry is written. If the browser has no IndexedDB it does nothing, and
`recallFolder` returns `null`.

## Example

```ts
import { pickFolder, rememberFolder, recallFolder, folderPermission, localFs } from "march/fs";

// Called from a click on "Open folder".
export async function openFolder() {
  const handle = await pickFolder({ id: "projects" });
  await rememberFolder("last-project", handle); // survives a reload
  return localFs(handle);
}

// Called when the app starts.
export async function reopenLast() {
  const handle = await recallFolder("last-project");
  if (!handle) return null;
  // Without a user gesture the state can only be read; request access from a click ("Reopen" button) instead.
  if ((await folderPermission(handle)) !== "granted") return { handle, needsClick: true };
  return localFs(handle);
}
```

## Common mistakes

- Expecting the folder to open silently after a reload. The handle comes back, the permission does not: ask with
  `folderPermission(handle, "readwrite", true)` from a click.
- Storing something other than the handle from `pickFolder()` (a path string is useless: browsers do not give paths).
- Forgetting to clear the entry when the user closes the project, so the next visit offers a folder they left.
