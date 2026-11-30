`opfsFs(dir?)` opens the origin private file system (OPFS): a fast, private storage area the browser gives to your site,
and returns it as a `FileSystem`. Unlike a folder the user picks, it needs no permission prompt and no click, and the
user does not see it in their file manager.

## When to use

- A project store for large or many files, where speed matters more than the in-memory model of `idbFs`.
- Several independent projects: pass a sub-folder name, `opfsFs("projects/blog")`.
- Not when the user must see the files on their disk (use `localFs(await pickFolder())`), or in browsers without OPFS.

## How it works

It reads `navigator.storage.getDirectory()` to get the origin's root folder, then walks the parts of `dir`, creating each
folder that is missing, and wraps the result in `localFs` with `kind: "opfs"`. All behaviour (errors, watching, etags,
polling for outside changes) is therefore that of `localFs`; the difference is where the handle comes from. Data stays
in the browser for this origin until the user clears site data or the browser evicts it under storage pressure; ask
`navigator.storage.persist()` if you need to reduce that risk.

The promise rejects with `FsError` `EACCES` and the message "this browser has no origin private file system" when the
API is missing. The returned object also has `handle`, the folder handle.

## Parameters

- `dir` — a path inside the OPFS root, such as `"projects/blog"`. Default `""` (the root). Missing folders are created.

Returns `Promise<FileSystem & { handle: DirHandle }>`.

## Example

```ts
import { opfsFs, readTextOr, writeText } from "march/fs";

// one OPFS folder per project
const fs = await opfsFs("projects/blog");

if ((await readTextOr(fs, "/index.md")) === "") await writeText(fs, "/index.md", "# My blog");

const stop = fs.watch!("/", (changes) => console.log(changes));
// ... later
stop();
```

## Common mistakes

- Forgetting `await`: unlike `memoryFs` or `idbFs`, the function itself is asynchronous.
- Expecting the files to appear on disk where the user can open them: OPFS is hidden from the user.
- Not handling the rejection in browsers without OPFS; fall back to `idbFs`.
