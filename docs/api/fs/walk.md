`walk` goes through every file and folder under a folder, one at a time, and hands you each path. It is an
`async` generator, so you use it with `for await`, and you can stop early with `break`. Most file-system tasks that
touch "everything in the project" (search, indexing, zipping, copying, building a file tree) are a `walk` loop.

## When to use

- Visiting every path under a folder, in a stable order: **walk**.
- Listing one folder's direct children: `fs.readdir(dir)` (no recursion).
- Copying a folder to another file system or packing it into a zip: `copy` and `toZip` already use `walk` inside.
- Skipping `node_modules` or whatever a `.gitignore` lists: pass `ignore` (see `gitignore`).

## How it works

`walk` reads a folder, sorts its entries (folders first, then files; names in alphabetical order inside each group),
and goes through them. For each entry it first asks `ignore(path, isDir)`: when that returns `true` the entry is
skipped and, for a folder, **not entered**. Otherwise the entry is yielded, and a folder is walked right after it
(depth first). So a folder comes before its children, and a folder's whole subtree comes before the next sibling.

The paths are absolute and normalized (`"/src/app.tsx"`), also when you start from a subfolder. The folder `dir`
itself is not yielded. Reading happens lazily, one folder at a time, so a huge tree starts producing results at once
and costs little memory. Each item is `{ path, type }` where `type` is `"file"`, `"dir"` or `"symlink"`. A missing
`dir` makes the first iteration throw `FsError` `ENOENT`.

## Parameters

- `fs` — the `FileSystem` to read.
- `dir` — where to start. Default `"/"`.
- `options.ignore` — `(path, isDir) => boolean`; return `true` to skip a path (and everything under a folder).
- `options.files` — `true` leaves the folders out of the results (they are still entered), so you only get files and
  symlinks.

## Example

```ts
import { idbFs, walk, readText, gitignore } from "march/fs";

const fs = idbFs("my-project");
const skip = gitignore(await readText(fs, "/.gitignore").catch(() => "node_modules\n"));

// Find every TypeScript file that mentions "TODO".
const hits: string[] = [];
for await (const entry of walk(fs, "/", { ignore: skip, files: true })) {
  if (!entry.path.endsWith(".ts")) continue;
  if ((await readText(fs, entry.path)).includes("TODO")) hits.push(entry.path);
  if (hits.length >= 50) break; // stop early: the walk ends here
}
```

## Common mistakes

- Forgetting `ignore`: `node_modules` and `.git` are walked like any other folder.
- Using `walk(...)` without `for await`; it returns a generator, nothing runs until you iterate it.
- Changing the tree while walking (deleting a folder you have not entered yet makes its read throw `ENOENT`).
