`treeFs` shows one revision of a repository (a commit, branch or tag) as a read-only file system. Everything that can
read a `march/fs` file system, such as a file tree, an editor or a diff tool, can then browse an old version of the
project without checking anything out, so the working folder stays untouched.

## When to use

- "Open this file as it was at commit abc123", or a history browser that shows a past tree: **treeFs**.
- Comparing two revisions with the tools that already read file systems: make a `treeFs` for each.
- A single file's text at a revision: `repo.readAt(path, rev)` is lighter.
- Going back in time for real, in the working folder: `repo.checkout(rev)`.

## How it works

It resolves `rev` to a commit (`repo.resolve`: a full or short id, `HEAD`, a branch, tag, `main~2` …; an unknown name
throws `GitError` `"notfound"`), reads the commit's whole tree once into a path map, and derives the folders from it.
The returned object is a `FileSystem` with `kind: "git"`:

- `readFile(path)`: the file's bytes at that revision (reads the object on demand); `GitError` `"notfound"` (with
  `fsCode: "ENOENT"`) when the path is not in the revision.
- `stat(path)`: `{ type: "file" | "symlink" | "dir", size, mtimeMs, mode }`; `mtimeMs` is the commit time; `null` for a missing path.
- `readdir(path)`: the folder's entries as `{ name, type }`.
- `writeFile`, `mkdir`, `rm`, `rename`: always throw a `GitError` `"invalid"` ("A revision is read-only", `fsCode: "EROFS"`).

The snapshot is taken when you call `treeFs`; later commits do not change it. Paths are absolute (`"/src/a.ts"`).

## Parameters

- `repo: Repo`: the repository.
- `rev: string`: any revision `repo.resolve` understands.

## Returns

`Promise<FileSystem>`: read-only, `kind: "git"`.

## Example

```ts
import { treeFs } from "march/git";

// Compare a file between the last release tag and the current branch
const old = await treeFs(repo, "v1.0.0");

const before = await old.readFile("/src/app.ts");
const after = await repo.readAt("src/app.ts", "work");
console.log(new TextDecoder().decode(before).length, "→", after?.length);

for (const e of await old.readdir("/")) console.log(e.type, e.name);
```

## Common mistakes

- Trying to edit through it. It is read-only on purpose; write to the working folder's `fs`.
- Expecting it to follow new commits. Call `treeFs` again after the repository changes.
- Reading thousands of files one by one in a loop for a full export: it works, but each read decompresses an object.
