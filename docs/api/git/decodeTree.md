`decodeTree` reads the bytes of a git tree object and returns its entries: the name, mode and object id of every file
and sub-folder in that directory at that commit. It is the low-level way to walk a repository's content one folder at
a time.

## When to use

- Reading a single folder of a commit by hand, for example in a lazy file tree that expands one level per click:
  **decodeTree** on `(await repo.objects.read(treeOid)).data`.
- Getting the whole project as a flat map of `path → { oid, mode }`: `repo.flatTree(commitOrTreeOid)`.
- Browsing an old revision with ordinary file-system calls: `treeFs(repo, rev)`.
- Making a tree: **encodeTree**.

## How it works

A tree is a sequence of records `"<mode> <name>\0"` followed by 20 raw bytes of the id. The function reads them in
order, converts the id to 40-character hex and returns the entries in the stored order (git's sort order: names as
bytes, directories as if followed by `/`). It does not recurse: an entry whose mode is `"40000"` is a sub-folder, and
you read its tree with another `repo.objects.read(entry.oid)`. It is synchronous and does not validate the data: pass
it only bytes of a tree object.

## Parameters

- `b: Uint8Array`: the content of a tree object, without the `tree <size>\0` header (what `objects.read(oid).data`
  gives).

## Returns

`TreeEntry[]`: `{ mode, name, oid }` for each child. `mode` is the octal string as stored: `"100644"` file, `"100755"`
executable, `"120000"` symlink, `"160000"` submodule, `"40000"` directory.

## Example

```ts
import { decodeTree, decodeCommit } from "march/git";

// List the top level of the latest commit
const head = await repo.headOid();
if (head) {
  const commit = decodeCommit((await repo.objects.read(head)).data);
  const root = decodeTree((await repo.objects.read(commit.tree)).data);
  for (const e of root) {
    console.log(e.mode === "40000" ? "dir " : "file", e.name, e.oid.slice(0, 7));
  }
}
```

## Common mistakes

- Feeding it a commit's bytes, or bytes that still have the `tree 123\0` header. Use the object's `data`.
- Comparing `mode` with the number `0o40000`. The mode is a string.
- Assuming it returns nested content. It returns one level only.
