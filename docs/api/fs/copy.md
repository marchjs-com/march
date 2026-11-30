`copy(from, src, to, dst, options?)` copies a file or a whole folder from one file system (or place) into another and
returns how many files it copied. The two file systems can be different providers, which is what makes it useful:
disk to IndexedDB, a zip into memory, OPFS to a picked folder.

## When to use

- Importing a project: `copy(localFs(handle), "/", idbFs("my-project"), "/")`.
- Exporting or backing up: copy an IndexedDB project into a folder the user picked.
- Opening a zip: `zipFs(bytes)` is already a `FileSystem`, copy it into the real project.
- Moving inside one tree is `fs.rename`; `mountFs` uses `copy` itself when a rename crosses two mounts.

## How it works

It `stat`s `src`. A missing path rejects with `FsError` `ENOENT`. A file is read and written to `dst` (parent folders are
made) and `1` is returned. A folder: `dst` is created, then `walk(from, src, options)` visits everything below it, each
folder is created and each file is read and written under the same relative path; the returned count is files only
(empty folders are created but not counted). `ignore` is a function like the one `gitignore` returns and skips paths and
whole folders (`node_modules`, `.git`). Files are copied one after another, in memory, whole; times and modes are not
copied, so the new files get their own modification time. Existing files at the target are overwritten, extra files
already there are kept.

## Parameters

- `from` — the source `FileSystem`.
- `src` — the path in `from`: a file or a folder.
- `to` — the destination `FileSystem` (can be the same object).
- `dst` — the path in `to`. For a folder it becomes the copy's root.
- `options.ignore` — `(path, isDir) => boolean`, skipped when true. Only used when `src` is a folder.

Returns `Promise<number>`.

## Example

```ts
import { copy, gitignore, readTextOr, idbFs, localFs, pickFolder } from "march/fs";

// call from a click: the browser asks the user for the folder
const disk = localFs(await pickFolder());
const project = idbFs("my-project");

// bring the folder in, leaving out what .gitignore lists and the git internals
const ignore = gitignore(await readTextOr(disk, "/.gitignore"));
const n = await copy(disk, "/", project, "/", { ignore: (p, dir) => p === "/.git" || ignore(p, dir) });
console.log(`${n} files imported`);
```

## Common mistakes

- Copying a folder into itself (same file system, `dst` under `src`): the walk keeps finding the new files.
- Expecting a merge report or progress: there is none; the number is only the final count.
- Forgetting that the source of a `pickFolder` needs user permission for the whole run.
