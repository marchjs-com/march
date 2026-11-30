`mountFs(table)` stitches several file systems into one tree. You give it a table of mount points and the file system
that serves each: `mountFs({ "/": project, "/vendor": zipOfLibs })`. Callers see one `FileSystem`, and each path is
routed to the mount that owns it.

## When to use

- A project whose parts live in different places: editable files in `idbFs`, read-only libraries from a `zipFs`, a
  generated folder in `memoryFs`.
- Showing a picked disk folder next to an in-browser scratch folder in a single file tree.
- To make one folder act as a whole file system of its own (a repository inside a project), use `subFs`, not a mount.

## How it works

Each entry maps a mount path to a file system. A path goes to the mount with the **longest matching prefix** and is
rewritten relative to it, so `/vendor/a.js` becomes `/a.js` in the zip. If you give no `"/"` mount, an empty `memoryFs()`
is added as the root.

- `readdir` of a folder above a mount shows the mount point as a folder (`/` lists `vendor`), merged with what the owner
  of that folder holds. `stat` of a mount point answers as a folder even when the mount is empty.
- `rename` inside one mount is a normal rename. Across two mounts it is a `copy` followed by removing the source, so it
  is not atomic and is slower.
- `watch(path, cb)` subscribes on every mount that overlaps the path and reports changes under their mounted paths.
- The result has `kind` `"mount"` and no `caps`; the capabilities of the individual mounts are not merged, and a mount
  that is read-only still rejects writes with its own error (for example `EROFS`).

## Parameters

- `table` — `Record<string, FileSystem>`: mount path (normalized) to file system.

Returns a `FileSystem`.

## Example

```ts
import { mountFs, idbFs, zipFs, memoryFs, readText, walk } from "march/fs";

const libsZip = new Uint8Array(await (await fetch("/libs.zip")).arrayBuffer());

const fs = mountFs({
  "/": idbFs("my-app"),          // the editable project
  "/vendor": await zipFs(libsZip), // libraries from a zip, mounted under /vendor
  "/tmp": memoryFs(),            // scratch space that vanishes on reload
});

console.log(await readText(fs, "/vendor/lib/index.js")); // read from the zip
await fs.writeFile("/tmp/out.txt", "build log");          // goes to memory
for await (const f of walk(fs, "/")) console.log(f.path); // one merged tree
```

## Common mistakes

- Mounting under a path whose parent does not exist in the owner: it still shows up in listings, but writes below the
  mount point go to the mount.
- Expecting a rename across mounts to be instant or atomic.
- Reading `fs.caps`: it is undefined for a mount; ask the individual file systems.
