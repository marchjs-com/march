`zipFs` opens a zip file as a file system. You give it the zip's bytes (a download, a dropped file, a fetched
archive) and get back a normal `FileSystem` that lives in memory: you can `readdir` it, `readText` from it, `walk` it,
and also change it. It is how an app lets people "open a zip" or import a project archive without a server.

## When to use

- A person drops a `.zip` or you download a project archive: **zipFs** on its bytes, then read it like a folder.
- Turning files back into a zip: `toZip`.
- Putting the archive's files into a persistent project: `copy(zip, "/", idbFs("project"), "/")`.
- Reading a zip you only need one file from: still **zipFs** (the whole zip is read into memory first).

## How it works

`zipFs` reads the zip's central directory and unpacks every entry into memory. Entries stored without compression and
entries compressed with deflate (the usual kind) are supported; the browser's `DecompressionStream` does the
inflating. Any other compression method makes it throw an `FsError` (`EACCES`) naming the file; bytes that are not
a zip throw `ENOENT` ("not a zip file"). Entries ending in `/` become empty folders; parent folders are created for
files.

The result is writable, but nothing is saved back to the original bytes: it is a copy in memory (`kind` is `"zip"`,
`caps` says not persistent). Changes can be watched like in any provider. To save, call `toZip` again.

## Parameters

- `data` — the zip as `Uint8Array` or `ArrayBuffer`.
- `options.strip` — when `true` and the archive has a single top-level folder holding everything (as GitHub's
  "Download ZIP" does, `repo-main/…`), that folder is removed so `/repo-main/src/a.ts` becomes `/src/a.ts`. If the
  archive has several top-level entries, nothing is removed. Default `false`.

Returns `Promise<FileSystem>`.

## Example

```ts
import { zipFs, walk, readText, copy, idbFs } from "march/fs";

// <input type="file" accept=".zip"> change handler
export async function importZip(file: File) {
  const zip = await zipFs(new Uint8Array(await file.arrayBuffer()), { strip: true });
  console.log(await readText(zip, "/package.json"));
  for await (const e of walk(zip, "/", { files: true })) console.log(e.path);
  // Keep it in this browser.
  return copy(zip, "/", idbFs("imported"), "/"); // number of files copied
}
```

## Common mistakes

- Expecting changes to persist: copy the files somewhere (`copy`) or write a new zip with `toZip`.
- Leaving `strip` off for a GitHub archive and then looking for `/package.json` instead of `/repo-main/package.json`.
- Opening very large archives: everything is held in memory.
