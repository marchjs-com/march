`localFs(handle, options?)` turns a folder handle of the browser's File System Access API into a `FileSystem`. With
the handle from `pickFolder()` it is a real folder on the user's computer: your app reads and writes the files the
user's editor, Git and build tools see too.

## When to use

- "Open folder" in an IDE or editor: `localFs(await pickFolder())`, then `walk`, `readText`, `writeText` as usual.
- Re-opening a remembered folder: `rememberFolder` / `recallFolder` plus `folderPermission`.
- A handle you already have from the origin private file system: `opfsFs()` wraps it for you.
- Not for data that must work without any permission: use `idbFs`.

## How it works

Every operation walks the handle (`getDirectoryHandle`, `getFileHandle`, `createWritable`) for the normalized path.
`kind` is `"local"` unless you pass another. Browser errors are translated: a not-found becomes `FsError` `ENOENT`,
a `NotAllowedError` becomes `EACCES`; `stat` returns `null` for a missing path. A file's etag comes from its modification
time and size.

**Watching.** Other programs change the disk, so `watch(path, cb)` finds those changes: with the browser's
`FileSystemObserver` where it exists, otherwise by polling the tree every `poll` ms (default `2000`) while the page is
visible. Changes made through this object are reported once as normal changes, never again as `external`;
changes found on disk are marked `external: true` (an editor can then use `saveChecked` and warn before overwriting).
`pollIgnore` is an `IgnoreFn` for folders the poll should skip; by default `node_modules`, `.git/objects` and
`.git/logs` are skipped because scanning them is slow (giving your own `pollIgnore` replaces that default).

The returned object also has `handle`, the root folder handle you gave.

## Parameters

- `root` — a `DirHandle` (`FileSystemDirectoryHandle`).
- `options.kind` — the `kind` string. Default `"local"`.
- `options.poll` — polling interval in ms. Default `2000`.
- `options.pollIgnore` — paths the polling scan skips.

## Example

```ts
import { localFs, pickFolder, rememberFolder, walk, readText, gitignore, readTextOr } from "march/fs";

// must run from a click: the browser shows its own folder picker
async function openProject(): Promise<void> {
  const handle = await pickFolder({ id: "my-ide" });
  await rememberFolder("last-project", handle);
  const fs = localFs(handle);

  const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
  for await (const f of walk(fs, "/", { ignore })) console.log(f.path);

  fs.watch!("/", (changes) => {
    for (const c of changes) if (c.external) console.log("edited outside the app:", c.path);
  });
}
```

## Common mistakes

- Creating the file system before the user granted access: reads reject with `EACCES`.
- Expecting instant detection of outside changes: polling is every 2 seconds by default and pauses in a hidden tab.
- Using it in browsers without File System Access (Firefox, Safari); check `canPickFolder()` first.
